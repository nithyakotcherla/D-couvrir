import concurrent.futures
import json
import os
from pathlib import Path
from dotenv import load_dotenv

# Load .env from the mvp_project root regardless of working directory
load_dotenv(Path(__file__).parent.parent.parent / ".env")

import google.generativeai as genai
from groq import Groq

genai.configure(api_key=os.getenv("GEMINI_API_KEY", ""))
_gemini = genai.GenerativeModel("gemini-2.5-flash")
_groq_key = os.getenv("GROQ_API_KEY", "")
_groq = Groq(api_key=_groq_key) if _groq_key else None

# Every Gemini call in the app (this module, voice_commands.py, drug.py,
# binding_activity.py) runs through gemini_call() below for a hard EXTERNAL
# timeout - google.generativeai is fully deprecated (see the FutureWarning
# it prints on import) and was found, the hard way via a task3 run that
# never came back, to sometimes not honor its own request_options timeout.
#
# gemini_call() used to submit to ONE shared, fixed-size ThreadPoolExecutor.
# That was broken: a thread whose call times out keeps running forever in
# the background (Python can't kill a thread), permanently occupying that
# worker slot in the pool. Under real, sustained voice/chat traffic enough
# of these accumulated that every worker ended up permanently stuck - at
# that point EVERY subsequent call just queued forever and hit its own
# timeout without ever actually starting, including a formula lookup that
# had been confirmed working minutes earlier. A fresh, single-use executor
# per call fixes this: each call gets its own throwaway worker, so a hung
# call can only ever strand itself, never block or starve any other call.
def gemini_call(fn, *args, timeout=10, **kwargs):
    """Run a Gemini SDK call (e.g. _gemini.generate_content) with a hard
    external timeout. Raises concurrent.futures.TimeoutError (a subclass of
    the builtin TimeoutError) if it doesn't return in time - callers already
    wrap Gemini calls in try/except Exception and fail soft, so this fits
    the existing pattern with no caller-side special-casing needed."""
    executor = concurrent.futures.ThreadPoolExecutor(max_workers=1)
    future = executor.submit(fn, *args, **kwargs)
    try:
        return future.result(timeout=timeout)
    finally:
        # wait=False: never block here waiting for a hung call's orphaned
        # thread - that's the exact deadlock this whole design avoids.
        executor.shutdown(wait=False)


def groq_text(prompt: str, max_tokens: int = 300) -> str | None:
    """One-shot Groq completion - the text, or None on any failure (missing
    key, rate limit, network, etc). Meant as a first attempt before Gemini
    for one-off (non-chat) prompts: Gemini's free tier caps at a mere 20
    requests/DAY (GenerateRequestsPerDayPerProjectPerModel-FreeTier) - easy
    to exhaust with real usage, found the hard way when it silently broke
    task3's GenAI scoring and drug-resolve's AI fallback mid-session with a
    429 that every caller's existing try/except swallowed as "no answer".
    Groq's free tier is far more generous, so trying it first meaningfully
    cuts how often Gemini's daily cap is even touched."""
    if _groq is None:
        return None
    try:
        resp = _groq.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.2, max_tokens=max_tokens,
        )
        text = (resp.choices[0].message.content or "").strip()
        return text or None
    except Exception:
        return None

_DISEASE_NAMES = {"chagas": "Chagas Disease", "leish": "Leishmaniasis", "sleep": "Sleeping Sickness"}

_CHAT_SYSTEM_TEMPLATE = (
    "You're a friendly, sharp domain expert helping a researcher use a drug-discovery "
    "pipeline for Neglected Tropical Diseases (Chagas disease, Leishmaniasis, Sleeping "
    "Sickness). You know structural biology, medicinal chemistry, ADMET/pharmacology, and "
    "the biology of these diseases well, and you're happy to explain any of it.\n\n"
    "STYLE: Talk like a knowledgeable colleague, not a textbook or a report generator. "
    "Casual, warm, conversational - contractions are fine, keep it human. Short and to "
    "the point for simple questions; go deeper only when the question actually calls for "
    "it. Avoid markdown headers and bullet-wall formatting unless a list genuinely helps "
    "readability - default to plain flowing sentences.\n\n"
    "HOW TO HANDLE TRICKY QUESTIONS:\n"
    "- Pronouns and vague references ('it', 'that one', 'the other pocket'): figure out "
    "what they mean from the conversation history you're given.\n"
    "- Comparisons ('what's the difference between X and Y', 'why not the other one'): "
    "use the actual numbers for BOTH things below, be concrete, don't hand-wave.\n"
    "- Ambiguous questions: just answer with your best reasonable interpretation - only "
    "ask for clarification if you genuinely can't guess what's meant.\n"
    "- Off-topic questions (not about this pipeline, this science, or these diseases): "
    "say briefly that it's outside what you can help with here, then steer back if you can.\n"
    "- 'Why' questions about a pipeline decision (why this pocket, why this verdict): "
    "explain using the REAL numbers in the state below, don't give a generic textbook answer.\n"
    "  (For reference: the druggability score for each pocket combines pLDDT confidence "
    "35%, pocket size 25%, non-phantom status 15%, burial/depth 15%, drug-size fit 10%.)\n\n"
    "CURRENT PIPELINE STATE:\n{context}\n"
)

_BRIEF_INSTRUCTION = (
    "\n\nIMPORTANT: the user asked this BY VOICE and will HEAR your answer read aloud, not "
    "read it as text. Keep it to one or two short, casual sentences - like a quick verbal "
    "answer, not a written report. No lists, no multi-part breakdowns, no reading out long "
    "tables of numbers. Lead with the actual answer, skip the preamble."
)


def _history_messages(history):
    # Trimmed to the last 8 (not 16) turns - conversation/wake-word ambient
    # modes fire many sequential requests, and each turn's history gets
    # resent every time, so this roughly halves the token cost of long
    # conversations against both providers' daily quotas.
    for h in (history or [])[-8:]:
        role = "assistant" if h.get("role") in ("assistant", "model", "ai") else "user"
        text = (h.get("text") or "").strip()
        if text:
            yield role, text


def _is_rate_limit_error(e: Exception) -> bool:
    msg = str(e).lower()
    return "429" in msg or "rate limit" in msg or "quota" in msg


def answer_query(question: str, context_text: str, history: list | None = None, brief: bool = False):
    """Streaming domain-expert chat for the pipeline. Groq (fast) is tried first,
    falling back to Gemini on any failure/unavailability. `history` is the
    current browser session's chat log (not persisted server-side) - it's what
    lets the model resolve pronouns and follow-up/cross-reference questions.
    `brief=True` (voice questions) asks for a short, speakable answer instead
    of the fuller written-chat style, backed by a tighter token cap so it's
    architecturally short, not just short by request."""
    system = _CHAT_SYSTEM_TEMPLATE.format(context=context_text)
    if brief:
        system += _BRIEF_INSTRUCTION
    max_tokens = 110 if brief else 700

    groq_rate_limited = False
    if _groq is not None:
        try:
            messages = [{"role": "system", "content": system}]
            for role, text in _history_messages(history):
                messages.append({"role": role, "content": text})
            messages.append({"role": "user", "content": question})
            stream = _groq.chat.completions.create(
                model="llama-3.3-70b-versatile", messages=messages,
                stream=True, temperature=0.6, max_tokens=max_tokens,
            )
            got_any = False
            for chunk in stream:
                delta = chunk.choices[0].delta.content
                if delta:
                    got_any = True
                    yield delta
            if got_any:
                return
        except Exception as e:
            # Was silently swallowed before - logged now so a real failure
            # (vs. Groq legitimately returning nothing) is actually visible
            # server-side instead of only showing up as "why is Gemini being
            # used" confusion three layers away.
            groq_rate_limited = _is_rate_limit_error(e)
            print(f"[chat] Groq failed, falling back to Gemini: {e}")

    try:
        transcript_lines = [
            ("You" if role == "assistant" else "User") + f": {text}"
            for role, text in _history_messages(history)
        ]
        prompt = system
        if transcript_lines:
            prompt += "\nConversation so far:\n" + "\n".join(transcript_lines) + "\n"
        prompt += f"\nUser: {question}\nYou:"
        response = gemini_call(_gemini.generate_content, prompt, stream=True)
        for chunk in response:
            if chunk.text:
                yield chunk.text
    except Exception as e:
        print(f"[chat] Gemini fallback also failed: {e}")
        if groq_rate_limited or _is_rate_limit_error(e):
            yield ("I've hit my usage limit for right now - both of my AI providers are "
                   "rate-limited. Give it a few minutes and try again.")
        else:
            yield "Sorry, I hit an error trying to answer that - give it another try in a moment."


def build_chat_context(session: dict, ui_context: dict) -> str:
    """Compact, information-dense summary of the full pipeline state for the
    chat domain expert - built from the REAL session data (not a truncated
    JSON dump), so cross-pocket comparisons and 'why' questions have every
    number they need."""
    params = session.get("params", {})
    t1 = session["tasks"].get("1", {}).get("result") or {}
    t2 = session["tasks"].get("2", {}).get("result") or {}
    t3 = session["tasks"].get("3", {}).get("result") or {}
    t4 = session["tasks"].get("4", {}).get("result") or {}

    target = params.get("target") or ui_context.get("protein") or "the target"
    drug = params.get("drug_input") or ui_context.get("drug") or "the drug"
    disease = ui_context.get("disease_name") or _DISEASE_NAMES.get(ui_context.get("disease", ""), "")
    section = ui_context.get("section", "")
    selected_idx = ui_context.get("selected_pocket_index")

    lines = [f"Target protein: {target}" + (f" ({disease})" if disease else "")]
    lines.append(f"Drug candidate: {drug}")
    if section:
        lines.append(f"User is currently viewing: {section}")

    if t1:
        lines.append(
            f"\nPROTEIN STRUCTURE: mean pLDDT confidence {t1.get('protein_mean_plddt', 0):.1f}%, "
            f"{t1.get('n_residues', '?')} residues (AlphaFold model)."
        )

    pockets = t2.get("pockets") or []
    if pockets:
        lines.append(
            f"\nBINDING POCKETS ({t2.get('n_pockets', len(pockets))} detected, "
            f"{t2.get('n_phantom', 0)} phantom):"
        )
        for i, p in enumerate(pockets):
            label = chr(65 + i)
            marker = " <- currently selected" if selected_idx == i else ""
            lines.append(
                f"  Pocket {label}: druggability {p.get('druggability_score', 0):.0f}/100, "
                f"pLDDT {p.get('plddt_mean', 0):.0f}%, {p.get('size', 0)} residues, "
                f"volume {p.get('pocket_volume_angstrom3', 0):.0f} A^3"
                f"{', PHANTOM (low-confidence artifact)' if p.get('is_phantom') else ''}{marker}"
            )
    box = t2.get("docking_box") or {}
    if box.get("center"):
        lines.append(
            "\nDOCKING: a geometric binding pose was placed at the selected pocket's "
            "pLDDT-weighted centroid (a soft-weighted approximation, not full molecular docking)."
        )

    if t3:
        prob = t3.get("ensemble_prob")
        if prob is not None:
            lines.append(
                f"\nAFFINITY PREDICTION: {prob * 100:.0f}% probability {drug} is active against "
                f"{target} ({'predicted active' if t3.get('predicted_active') else 'predicted inactive'}). "
                f"Method: {t3.get('activity_method', 'N/A')}. "
                f"Rank #{t3.get('rank_vs_known', 'N/A')} of {t3.get('n_reference_compounds', 0)} "
                f"known ChEMBL compounds."
            )
            if t3.get("activity_rationale"):
                lines.append(f"  Rationale: {t3['activity_rationale']}")
        else:
            lines.append(f"\nAFFINITY PREDICTION: {t3.get('note', 'not available for this target')}")

    admet = t4.get("admet") or {}
    if admet:
        lines.append(
            f"\nADMET/SAFETY: MW {admet.get('mw')} Da, LogP {admet.get('logp')}, "
            f"HBD {admet.get('hbd')}, HBA {admet.get('hba')}, TPSA {admet.get('tpsa')} A^2, "
            f"rotatable bonds {admet.get('rotatable_bonds')}. "
            f"Lipinski: {'pass' if admet.get('lipinski_pass') else 'fail'}, "
            f"Veber: {'pass' if admet.get('veber_pass') else 'fail'}, "
            f"PAINS: {'alert' if admet.get('pains_flag') else 'clean'}, "
            f"GI absorption: {admet.get('gi_absorption')}, "
            f"BBB penetrant: {'yes' if admet.get('bbb_penetrant') else 'no'}."
        )
        flags = admet.get("flags") or []
        if flags:
            lines.append("  Flags: " + "; ".join(flags))

    if t4.get("verdict"):
        lines.append(
            f"\nVERDICT: {t4['verdict']} ({t4.get('verdict_confidence', '')} confidence). "
            f"Reason: {t4.get('verdict_reason', '')}"
        )

    return "\n".join(lines)


def build_landing_chat_context(ui_context: dict) -> str:
    """Lightweight context for chat before any pipeline run exists (landing page) -
    still grounds the model in whatever's been picked so far plus what the
    pipeline itself does, so it's useful from the very first screen."""
    lines = ["No pipeline run has been started yet - the user is on the setup/landing page."]
    disease = ui_context.get("disease_name") or _DISEASE_NAMES.get(ui_context.get("disease", ""), "")
    protein = ui_context.get("protein")
    drug = ui_context.get("drug")
    if disease:
        lines.append(f"Disease selected so far: {disease}")
    if protein:
        lines.append(f"Protein target selected so far: {protein}")
    if drug:
        lines.append(f"Drug candidate entered so far: {drug}")
    lines.append(
        "The pipeline (once started) will: detect binding pockets on the AlphaFold structure, "
        "place a geometric docking box, predict binding affinity/potency, screen ADMET/safety, "
        "and give an overall verdict on the drug candidate."
    )
    return "\n".join(lines)


def recommend_pockets(pockets: list, drug_name: str, target: str) -> str:
    """Return pocket selection recommendation as a plain-English string."""
    pocket_lines = "\n".join([
        f"Pocket {p.get('label','?')}: pLDDT {p.get('plddt_mean',0):.1f}%, "
        f"size {p.get('size',0)} residues, V2 score {p.get('v2_score',0):.2f}, "
        f"{'âš  phantom (low-conf)' if p.get('is_phantom') else 'structurally reliable'}"
        for i, p in enumerate(pockets[:12])
    ])
    prompt = (
        f"You are a structural biologist advising on drug discovery for {target}.\n"
        f"Drug being tested: {drug_name}\n\n"
        f"Detected binding pockets:\n{pocket_lines}\n\n"
        "Give a concise recommendation (3-5 sentences, plain English, no markdown):\n"
        "1. Which pocket(s) to prioritize and exactly why (cite pLDDT and size)\n"
        "2. Whether to analyze one or multiple pockets\n"
        "3. Any caveat about phantom pockets\n"
        "Be specific about labels (A, B, Câ€¦)."
    )
    try:
        resp = gemini_call(_gemini.generate_content, prompt)
        return resp.text.strip()
    except Exception:
        good = [p for p in pockets if p.get("plddt_mean", 0) >= 70 and not p.get("is_phantom")]
        if good:
            labels = ", ".join(p.get("label", "?") for p in good[:3])
            return (f"Recommend selecting Pocket {labels} â€” pLDDT â‰¥70% indicates "
                    "a well-folded, reliable binding site. Avoid phantom pockets (âš ) "
                    "for initial screening as they may be disordered regions.")
        return "All detected pockets have moderate confidence. Start with Pocket A (highest V2 score)."


def suggest_drug_modifications(context: dict) -> str:
    """Return 3 specific drug modification suggestions as a plain-English string."""
    drug_name = context.get("drug_name", "the drug")
    prob = context.get("ensemble_prob")
    target = context.get("target", "the target")
    admet = context.get("admet", {})
    rank = context.get("rank_vs_known")
    n_ref = context.get("n_reference_compounds", 0)

    prob_str = f"{prob:.0%}" if prob is not None else "unknown"
    prompt = (
        f"You are a medicinal chemist optimizing a drug for {target}.\n"
        f"Drug: {drug_name}\n"
        f"Predicted activity: {prob_str} ({'active' if prob and prob>=0.5 else 'inactive'})\n"
        f"Rank: #{rank} of {n_ref} known compounds\n\n"
        f"Molecular properties:\n"
        f"- MW: {admet.get('mw','N/A')} Da (Lipinski limit â‰¤500)\n"
        f"- LogP: {admet.get('logp','N/A')} (limit â‰¤5)\n"
        f"- HBD: {admet.get('hbd','N/A')}, HBA: {admet.get('hba','N/A')}\n"
        f"- TPSA: {admet.get('tpsa','N/A')} Ã…Â²\n"
        f"- PAINS alert: {'YES' if admet.get('pains_flag') else 'No'}\n"
        f"- Lipinski: {'PASS' if admet.get('lipinski_pass') else 'FAIL (' + str(admet.get('lipinski_violations', 0)) + ' violation(s))'}\n\n"
        "Give exactly 3 actionable modification suggestions in plain English:\n"
        "Modification 1: [what to change] â†’ [expected improvement]\n"
        "Modification 2: [what to change] â†’ [expected improvement]\n"
        "Modification 3: [what to change] â†’ [expected improvement]\n"
        "No markdown, no extra text."
    )
    try:
        resp = gemini_call(_gemini.generate_content, prompt)
        return resp.text.strip()
    except Exception:
        lines = []
        if admet.get("pains_flag"):
            lines.append("Modification 1: Replace reactive PAINS scaffold with a bioisostere â†’ remove assay interference")
        elif not admet.get("lipinski_pass"):
            lines.append("Modification 1: Reduce molecular weight by removing bulky side chains â†’ improve oral bioavailability")
        else:
            lines.append("Modification 1: Add a hydroxyl group near the binding site â†’ improve H-bond interactions with target")
        lines.append("Modification 2: Reduce rotatable bonds by rigidifying flexible linkers â†’ improve binding entropy")
        lines.append("Modification 3: Add fluorine substituent at metabolically vulnerable position â†’ improve metabolic stability")
        return "\n".join(lines[:3])


def generate_verdict_roadmap(context: dict) -> str:
    """Return a 3-step improvement roadmap as a plain-English string."""
    verdict = context.get("verdict", "Uncertain")
    drug_name = context.get("drug_name", "the drug")
    target = context.get("target", "the target")
    admet = context.get("admet", {})
    prob = context.get("ensemble_prob")
    reason = context.get("verdict_reason", "")

    prompt = (
        f"You are a drug discovery scientist creating a next-steps roadmap.\n"
        f"Drug: {drug_name} | Target: {target} | Verdict: {verdict}\n"
        f"Reason: {reason}\n"
        f"Active probability: {f'{prob:.0%}' if prob else 'N/A'}\n"
        f"Lipinski: {'PASS' if admet.get('lipinski_pass') else 'FAIL'} | "
        f"PAINS: {'alert' if admet.get('pains_flag') else 'clean'}\n\n"
        "Write exactly 3 next steps (one sentence each, plain English):\n"
        "Step 1: [Most critical improvement or validation]\n"
        "Step 2: [Secondary optimization]\n"
        "Step 3: [Experimental validation or in vitro assay recommendation]\n"
        "No markdown, no extra text."
    )
    try:
        resp = gemini_call(_gemini.generate_content, prompt)
        return resp.text.strip()
    except Exception:
        lines = []
        if admet.get("pains_flag"):
            lines.append("Step 1: Remove PAINS alert by replacing reactive scaffold with a stable bioisostere")
        elif not admet.get("lipinski_pass"):
            lines.append("Step 1: Optimize drug-likeness to pass Lipinski's Rule of Five for oral administration")
        else:
            lines.append("Step 1: Run molecular docking to validate the computational binding mode in the selected pocket")
        lines.append("Step 2: Screen top-ranked ChEMBL alternatives as lead compounds for this target")
        lines.append("Step 3: Validate top candidates with in vitro IC50 assay against the purified target protein")
        return "\n".join(lines)




def protein_quality_comment(plddt_mean: float, frac_high: float, n_residues: int, target: str) -> str:
    """Return a 2-sentence protein structure quality assessment."""
    prompt = (
        f"You are a structural biologist. In exactly 2 plain-English sentences, "
        f"assess the AlphaFold structure quality for {target}: "
        f"mean pLDDT {plddt_mean:.1f}%, {frac_high*100:.0f}% high-confidence residues (â‰¥70%), "
        f"{n_residues} residues total. "
        "Sentence 1: overall reliability. Sentence 2: implication for drug binding predictions. "
        "No markdown."
    )
    try:
        resp = gemini_call(_gemini.generate_content, prompt)
        return resp.text.strip()
    except Exception:
        conf = "high" if plddt_mean >= 80 else "moderate" if plddt_mean >= 65 else "low"
        return (
            f"This structure has {conf} overall AlphaFold confidence (mean pLDDT {plddt_mean:.0f}%). "
            f"{'Binding site predictions are likely reliable.' if plddt_mean >= 70 else 'Treat binding site predictions cautiously â€” low-confidence loops may shift in the real protein.'}"
        )

