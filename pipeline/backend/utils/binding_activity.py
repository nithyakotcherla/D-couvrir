"""binding_activity.py — structure-aware drug-activity probability.

Corrects the old "active probability", which was a ligand-only ChEMBL QSAR:
it ignored the protein and the binding pocket entirely and returned None for
any target without ChEMBL data. This computes an estimate that combines
several PRE-EXISTING models/scores according to the actual protein, drug AND
pocket, and always produces a value:

  1. Ligand QSAR    — the existing RF/XGB/LGB ensemble trained on real ChEMBL
                      IC50 bioactivity for this target (data-driven prior; may
                      be absent for targets without ChEMBL data).
  2. Drug-likeness  — RDKit QED (Quantitative Estimate of Drug-likeness), a
                      standard published model, with a Lipinski fallback.
  3. Pocket quality — the target's top binding pocket's druggability score,
                      which already folds in pLDDT confidence, size, burial
                      and phantom-ness (see task2._druggability_score).
  4. GenAI refine   — Gemini reviews the protein + drug + pocket and returns a
                      structure-aware probability plus a plain-English
                      scientific rationale. It's blended as a minority
                      corrective nudge over the deterministic estimate, so the
                      number stays reproducible and degrades gracefully when
                      the LLM (or its quota) is unavailable.

Signals are pooled in LOG-ODDS space (logarithmic opinion pooling) — the
standard principled way to combine independent probabilistic evidence.
"""
import json
import math
import re

_EPS = 1e-6


def _logit(p: float) -> float:
    p = min(max(p, _EPS), 1 - _EPS)
    return math.log(p / (1 - p))


def _sigmoid(x: float) -> float:
    if x >= 0:
        z = math.exp(-x)
        return 1.0 / (1.0 + z)
    z = math.exp(x)
    return z / (1.0 + z)


def _clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


def compute_qed(smiles: str):
    """RDKit QED drug-likeness in [0,1] (a standard pre-existing model).
    Returns None if RDKit can't parse the molecule."""
    try:
        from rdkit import Chem
        from rdkit.Chem import QED
        mol = Chem.MolFromSmiles(smiles)
        if mol is None:
            return None
        return float(QED.qed(mol))
    except Exception:
        return None


def _druglikeness_prob(qed, lipinski):
    """Drug-likeness evidence as a probability-like signal in [0,1]."""
    if qed is not None:
        base = qed  # QED is already ~[0,1] and behaves as a drug-likeness prob
    else:
        v = (lipinski or {}).get("violations")
        base = 0.5 if v is None else 1.0 - 0.2 * float(v)
    return _clamp(base, 0.05, 0.95)


def _pocket_prob(pocket):
    """Pocket-druggability evidence in [0,1]. druggability_score (0-100)
    already incorporates pLDDT confidence, size, burial and phantom-ness."""
    if not pocket:
        return None
    score = pocket.get("druggability_score")
    if score is None:
        score = pocket.get("v2_score")
    if score is None:
        return None
    p = score / 100.0 if score > 1.0 else float(score)
    if pocket.get("is_phantom"):
        p *= 0.6  # an algorithmic-artifact ("phantom") pocket is weak evidence
    return _clamp(p, 0.05, 0.95)


def _fallback_rationale(target, drug_name, qsar_prob, p_pocket, qed, p_final):
    parts = [f"Estimated {p_final*100:.0f}% probability that {drug_name} is active against {target}."]
    if qsar_prob is not None:
        parts.append(
            f"Its similarity to known ChEMBL actives for this target gives a ligand-based "
            f"signal of {qsar_prob*100:.0f}%."
        )
    else:
        parts.append("No ChEMBL bioactivity data was available for this target, so the estimate "
                     "leans on structural and drug-likeness evidence.")
    if p_pocket is not None:
        quality = "a strong, druggable" if p_pocket >= 0.6 else "a moderate" if p_pocket >= 0.4 else "a weak"
        parts.append(f"The top binding pocket is {quality} site ({p_pocket*100:.0f}% druggability).")
    if qed is not None:
        parts.append(f"Drug-likeness (QED) is {qed:.2f}.")
    return " ".join(parts)


def _parse_genai_assessment(text):
    text = (text or "").strip()
    if not text:
        return None, None
    m = re.search(r'\{.*\}', text, re.S)
    data = json.loads(m.group(0) if m else text)
    prob = data.get("probability")
    prob = float(prob) if prob is not None else None
    if prob is not None:
        prob = _clamp(prob, 0.0, 1.0)
    rationale = data.get("rationale")
    return prob, (rationale.strip() if isinstance(rationale, str) else None)


def _genai_assess(target, drug_name, drug_smiles, qed, lipinski, pocket, protein_plddt, qsar_prob):
    """Ask an LLM to review protein + drug + pocket and return
    (probability_or_None, rationale_or_None). Fails soft on any error/quota.

    Tries Groq first, Gemini second: Gemini's free tier caps at a mere 20
    requests/DAY (found the hard way when it silently broke this exact
    scoring step mid-session with a 429 the try/except below just
    swallowed as "no GenAI signal") - Groq's free tier is far more
    generous, so trying it first meaningfully cuts how often that daily
    cap is even touched."""
    lip = lipinski or {}
    pk = pocket or {}
    prompt = (
        "You are a computational medicinal chemist estimating whether a drug candidate is "
        "biochemically ACTIVE (binds and inhibits) against a specific protein target and its "
        "top binding pocket. Weigh the ligand's known-active similarity, its drug-likeness, and "
        "the quality/druggability of the actual binding pocket.\n\n"
        f"Target protein: {target} (mean AlphaFold pLDDT confidence: {protein_plddt}).\n"
        f"Drug: {drug_name}\nSMILES: {drug_smiles}\n"
        f"Molecular properties — MW {lip.get('mw','?')}, LogP {lip.get('logp','?')}, "
        f"HBD {lip.get('hbd','?')}, HBA {lip.get('hba','?')}, TPSA {lip.get('tpsa','?')}, "
        f"QED drug-likeness {qed if qed is not None else '?'}, "
        f"Lipinski violations {lip.get('violations','?')}.\n"
        f"Top binding pocket — druggability {pk.get('druggability_score','?')}/100, "
        f"mean pLDDT {pk.get('plddt_mean','?')}, size {pk.get('size','?')} residues, "
        f"volume {pk.get('pocket_volume_angstrom3','?')} A^3, "
        f"{'flagged as a low-confidence PHANTOM pocket' if pk.get('is_phantom') else 'structurally reliable'}.\n"
        f"Ligand-based QSAR prior from ChEMBL actives: "
        f"{f'{qsar_prob*100:.0f}%' if qsar_prob is not None else 'unavailable (no ChEMBL data)'}.\n\n"
        "Give your best-calibrated estimate. Respond with STRICT JSON only, no markdown:\n"
        '{\"probability\": <0.0-1.0>, \"rationale\": \"<2-3 sentence plain-English scientific '
        'explanation citing the pocket, drug-likeness and any ligand evidence>\"}'
    )
    try:
        from utils.llm import groq_text
        prob, rationale = _parse_genai_assessment(groq_text(prompt, max_tokens=400))
        if prob is not None:
            return prob, rationale
    except Exception:
        pass

    try:
        from utils.llm import _gemini, gemini_call
    except Exception:
        return None, None
    if _gemini is None:
        return None, None
    try:
        # A hard timeout matters here: this call sits in the middle of task3's
        # synchronous pipeline run, and the Gemini SDK's default retry/backoff
        # behavior under rate-limiting (429) can otherwise stall a single task3
        # run for a long time, making the whole pipeline look hung. GenAI is
        # already a minority, gracefully-optional signal (see predict_activity)
        # - failing fast here just means the deterministic estimate is used
        # alone, not a broken result.
        #
        # request_options={"timeout": 8} alone isn't trustworthy: this SDK
        # (google.generativeai) is fully deprecated (see the FutureWarning it
        # prints on import), and was found - the hard way, via a task3 run
        # that never came back - to sometimes just not honor it. gemini_call
        # (utils/llm.py) enforces the timeout externally via a disposable
        # per-call executor, not a shared pool - a shared pool was tried
        # here first and found to eventually starve itself under real
        # traffic (see gemini_call's own docstring for the full story).
        resp = gemini_call(_gemini.generate_content, prompt, request_options={"timeout": 8})
        return _parse_genai_assessment(resp.text)
    except Exception:
        return None, None


def predict_activity(*, drug_smiles, drug_name, target, qsar_prob,
                     pocket, protein_plddt, lipinski, use_genai=True):
    """Corrected, structure-aware probability that `drug` is active against
    `target` at its top `pocket`. Returns a dict with the probability, the
    per-signal component breakdown, a scientific rationale, and the method.

    `qsar_prob` may be None (no ChEMBL data) — the estimate still works from
    the pocket and drug-likeness evidence."""
    qed = compute_qed(drug_smiles)
    p_drug = _druglikeness_prob(qed, lipinski)
    p_pocket = _pocket_prob(pocket)

    # Weighted logarithmic opinion pooling over whatever signals are present.
    # Ligand QSAR is the strongest direct activity signal when available.
    terms = []
    if qsar_prob is not None:
        terms.append((0.55, _clamp(float(qsar_prob), _EPS, 1 - _EPS)))
    if p_pocket is not None:
        terms.append((0.28, p_pocket))
    terms.append((0.17, p_drug))
    wsum = sum(w for w, _ in terms)
    logit_base = sum((w / wsum) * _logit(p) for w, p in terms)
    p_base = _sigmoid(logit_base)

    genai_prob, rationale = (None, None)
    if use_genai:
        genai_prob, rationale = _genai_assess(
            target, drug_name, drug_smiles, qed, lipinski, pocket, protein_plddt, qsar_prob
        )

    # GenAI is a minority corrective nudge; the deterministic base dominates so
    # the number stays reproducible and is unaffected when the LLM is down.
    if genai_prob is not None:
        p_final = 0.72 * p_base + 0.28 * genai_prob
    else:
        p_final = p_base
    p_final = _clamp(p_final, 0.02, 0.98)

    if not rationale:
        rationale = _fallback_rationale(target, drug_name, qsar_prob, p_pocket, qed, p_final)

    method = "log-odds pooling of " + " + ".join(
        n for n, ok in [
            ("ligand QSAR (ChEMBL)", qsar_prob is not None),
            ("pocket druggability", p_pocket is not None),
            ("QED drug-likeness", True),
        ] if ok
    )
    if genai_prob is not None:
        method += " + GenAI refinement"

    return {
        "probability": round(p_final, 4),
        "components": {
            "ligand_qsar": round(float(qsar_prob), 4) if qsar_prob is not None else None,
            "pocket_druggability": round(p_pocket, 4) if p_pocket is not None else None,
            "drug_likeness_qed": round(qed, 4) if qed is not None else None,
            "genai_estimate": round(genai_prob, 4) if genai_prob is not None else None,
            "deterministic_base": round(p_base, 4),
        },
        "rationale": rationale,
        "method": method,
    }
