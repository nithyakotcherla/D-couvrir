"""Multi-Candidate Comparison Board.

A "comparison" is just a group of normal runs that share one `compare_id`. Each
drug is resolved, turned into a standard run, and pushed through tasks 1→4 with
auto-approval (compare mode skips the manual approve gate). The frontend polls
GET /compare/{id} to render a ranked table. Heavy lifting (tasks 1–4) is
unchanged — this module only orchestrates.
"""
import asyncio
import uuid

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

import db
from routes.pipeline import TARGETS, STRINGENCY_MAP, _run_task_bg

router = APIRouter()

# Cap concurrent full-pipeline runs so a 10-drug batch doesn't exhaust the
# thread-pool / hammer AlphaFold + PubChem all at once.
_MAX_CONCURRENCY = 2


class CompareRequest(BaseModel):
    owner: str = ""
    project_name: str = ""
    target: str
    drugs: list[str]                 # display names or SMILES
    confidence_mode: str = "C4"
    stringency: str = "balanced"


async def _run_full_pipeline(run_id: str):
    """Run tasks 1..4 sequentially, auto-approving between each (compare mode).

    Stops early if a task errors out (a later task can't run without its
    predecessor's result). Marks the run 'complete' once task 4 approves.
    """
    for n in (1, 2, 3, 4):
        await _run_task_bg(run_id, n)                      # writes result to db
        session = await db.get_run(run_id)
        if session is None:
            return
        tstate = session["tasks"].get(str(n), {})
        if tstate.get("status") == "error" or tstate.get("result") is None:
            # Surface the failure at run level and stop this candidate.
            session["status"] = "error"
            await db.update_run(run_id, session)
            return
        tstate["approved"] = True
        tstate["status"] = "approved"
        session["stage"] = n
        session["status"] = "complete" if n == 4 else "running"
        await db.update_run(run_id, session)


@router.post("/compare/start")
async def compare_start(body: CompareRequest):
    target_info = TARGETS.get(body.target)
    if not target_info:
        raise HTTPException(status_code=400, detail=f"Unknown target: {body.target}")
    drugs = [d.strip() for d in body.drugs if d and d.strip()]
    if not drugs:
        raise HTTPException(status_code=400, detail="At least one drug is required")

    compare_id = str(uuid.uuid4())
    stringency = STRINGENCY_MAP.get(body.stringency.lower(), STRINGENCY_MAP["balanced"])

    from utils.drug import resolve_drug

    run_ids: list[str] = []
    for drug in drugs:
        try:
            resolved = await asyncio.to_thread(resolve_drug, drug)
        except Exception:
            resolved = {"name": drug, "smiles": ""}
        params = {
            "target": body.target,
            "uniprot_id": target_info["uniprot"],
            "chembl_id": target_info["chembl"],
            "drug_input": resolved.get("name", drug),
            "drug_smiles": resolved.get("smiles", ""),
            "confidence_mode": body.confidence_mode.upper(),
            "ic50_cutoff": stringency["ic50_cutoff"],
            "plddt_threshold": stringency["plddt_threshold"],
            "owner": body.owner.strip(),
            "project_name": body.project_name.strip(),
        }
        session = await db.create_run(params)
        await db.set_run_meta(session["run_id"], compare_id=compare_id)
        run_ids.append(session["run_id"])

    # Fan out with bounded concurrency. Fire-and-forget: the client polls
    # GET /compare/{id} for progress.
    sem = asyncio.Semaphore(_MAX_CONCURRENCY)

    async def _worker(rid: str):
        async with sem:
            try:
                await _run_full_pipeline(rid)
            except Exception:
                s = await db.get_run(rid)
                if s:
                    s["status"] = "error"
                    await db.update_run(rid, s)

    async def _run_all():
        # Warm caches with the first candidate ALONE: the first run against a
        # target downloads the AlphaFold structure, pulls ChEMBL, and trains the
        # models — all of which are then cached and reused. Running it solo first
        # avoids every candidate racing to do that same expensive work at once.
        if run_ids:
            await _worker(run_ids[0])
        # return_exceptions so one failed candidate never cancels the batch
        await asyncio.gather(*[_worker(r) for r in run_ids[1:]], return_exceptions=True)

    # Fire-and-forget: create_task needs a coroutine (not the Future gather()
    # returns), so wrap the gather in _run_all().
    asyncio.create_task(_run_all())

    return {"compare_id": compare_id, "run_ids": run_ids, "n": len(run_ids)}


def _row_status(session: dict) -> str:
    """Coarse per-candidate status for the polling table."""
    tasks = session.get("tasks", {})
    if (tasks.get("4", {}).get("result")) is not None:
        return "complete"
    if any(tasks.get(str(n), {}).get("status") == "error" for n in (1, 2, 3, 4)):
        return "error"
    if session.get("status") == "error":
        return "error"
    if any(tasks.get(str(n), {}).get("result") is not None for n in (1, 2, 3)):
        return "running"
    return "pending"


# Human labels for the pipeline stages, so an error can say WHERE it failed.
_STAGE_LABEL = {1: "structure & drug lookup", 2: "pocket detection",
                3: "potency model", 4: "safety screen"}


def _error_reason(session: dict) -> str | None:
    """Turn a failed candidate's raw task error into a short, plain-English reason
    the user can act on (e.g. an unrecognised drug name), not a bare 'error'."""
    tasks = session.get("tasks", {})
    task_num, raw = None, ""
    for n in (1, 2, 3, 4):
        t = tasks.get(str(n), {})
        if t.get("status") == "error":
            task_num, raw = n, (t.get("error") or "")
            break
    if task_num is None:
        return "The pipeline stopped before finishing. Try running this drug again."

    low = raw.lower()
    if any(k in low for k in ("resolve", "pubchem", "not found", "no cid", "could not identify")):
        return "Couldn't identify this drug — no matching structure was found. Check the spelling or paste a SMILES string."
    if "featurize" in low or "fingerprint" in low:
        return "Couldn't read this drug's molecular structure, so activity couldn't be predicted."
    if "smiles" in low:
        return "This drug has no usable molecular structure (SMILES), so it can't be modelled."
    if "alphafold" in low or "structure" in low and task_num == 1:
        return "The protein structure download failed — a network issue with AlphaFold. Try again shortly."
    if "chembl" in low or "timeout" in low or "timed out" in low:
        return "A data source (ChEMBL) was slow or unavailable. Try running this drug again."
    # Fallback: first line of the real message + the stage it failed at.
    first = (raw.strip().splitlines() or ["Unknown error"])[0][:160]
    return f"Failed during {_STAGE_LABEL.get(task_num, 'the pipeline')}: {first}"


@router.get("/compare/{compare_id}")
async def compare_summary(compare_id: str):
    rows = []
    for rid in await db.run_ids_for_compare(compare_id):
        s = await db.get_run(rid)
        if not s:
            continue
        tasks = s.get("tasks", {})
        t2 = tasks.get("2", {}).get("result") or {}
        t3 = tasks.get("3", {}).get("result") or {}
        t4 = tasks.get("4", {}).get("result") or {}
        admet = t4.get("admet", {})
        pockets = t2.get("pockets") or []
        status = _row_status(s)
        rows.append({
            "run_id": rid,
            "drug": s.get("params", {}).get("drug_input"),
            "status": status,
            "error_reason": _error_reason(s) if status == "error" else None,
            "ensemble_prob": t3.get("ensemble_prob"),
            "rank_vs_known": t3.get("rank_vs_known"),
            "n_reference": t3.get("n_reference_compounds"),
            "top_pocket_plddt": (pockets[0].get("plddt_mean") if pockets else None),
            "lipinski_pass": admet.get("lipinski_pass"),
            "pains_flag": admet.get("pains_flag"),
            "verdict": t4.get("verdict"),
            "verdict_confidence": t4.get("verdict_confidence"),
        })
    if not rows:
        raise HTTPException(status_code=404, detail="Comparison not found")
    done = sum(1 for r in rows if r["status"] in ("complete", "error"))
    return {"compare_id": compare_id, "rows": rows,
            "done": done, "total": len(rows), "complete": done == len(rows)}
