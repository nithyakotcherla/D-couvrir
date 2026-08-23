"""Drug resolution: name / SMILES / molecular formula → 3D SDF + properties via RDKit."""
import base64
import os
import re
import time
import urllib.parse

import httpx
from rdkit import Chem
from rdkit.Chem import Descriptors, rdMolDescriptors
from rdkit.Chem.Draw import rdMolDraw2D

PUBCHEM = "https://pubchem.ncbi.nlm.nih.gov/rest/pug"
CIR = "https://cactus.nci.nih.gov/chemical/structure"

# Known compounds (NTD reference drugs this app is built around, plus a
# couple of specific formulas confirmed needed in practice) - checked first
# in resolve_drug(), before any network/AI call. Added because formula-to-
# exact-structure recall turned out to be unreliable even for an LLM given
# explicit domain hints: asked to guess Benznidazole's structure from its
# own formula (C12H12N4O3), it returned a chlorine-containing SMILES that
# doesn't even match the requested formula. Every entry's SMILES here was
# verified directly against a real PubChem lookup (either a successful
# name/CIR resolution in production, or a direct fastformula query run by
# hand), never just recalled from memory - a hardcoded wrong value would be
# worse than the honest failure it replaces, so only add an entry once it's
# actually been confirmed correct this way.
_KNOWN_COMPOUNDS = {
    "benznidazole": {"name": "Benznidazole", "smiles": "O=C(Cn1ccnc1[N+](=O)[O-])NCc1ccccc1", "formula": "C12H12N4O3"},
    # PubChem CID 5761 (LSD) - the first/top fastformula match for this formula.
    "lsd": {"name": "LSD", "smiles": "CCN(CC)C(=O)C1CN(C2CC3=CNC4=CC=CC(=C34)C2=C1)C", "formula": "C20H25N3O"},
    # PubChem CID 854026 - no common/trade name, only an IUPAC one, so the
    # formula doubles as its display name (same convention resolve_drug()
    # already falls back to elsewhere when no name is available).
    "c15h18n2o": {"name": "C15H18N2O", "smiles": "CC=C1C2CC3=C(C1(CC(=C2)C)N)C=CC(=O)N3", "formula": "C15H18N2O"},
}
_KNOWN_COMPOUNDS_BY_FORMULA = {v["formula"]: v for v in _KNOWN_COMPOUNDS.values()}

# Formula-search fallback of last resort (see _gemini_resolve_smiles):
# CIR can't help with formula input the way it can for name/SMILES - it
# resolves one already-known identifier to a structure, it isn't a database
# you can search by formula. Gemini is Google's own API, so calling it from
# Cloud Run isn't subject to the same egress block PubChem applies.
try:
    import google.generativeai as genai
    genai.configure(api_key=os.getenv("GEMINI_API_KEY", ""))
    _gemini = genai.GenerativeModel("gemini-2.5-flash")
except Exception:
    _gemini = None

# PubChem's PUG-REST consistently 503s requests from Cloud Run's default
# egress (a NAT IP pool shared across many other Google Cloud tenants'
# traffic) even with a descriptive User-Agent and retries - confirmed by
# hand: the identical request succeeds immediately from a plain dev
# network. Header + retry stay on as cheap, harmless best practice (and do
# help with PubChem's normal transient 503s), but the real fix is the CIR
# fallback below: a differently-hosted resolver (NCI CADD, not NCBI/
# PubChem's infrastructure) not subject to the same block.
_PUBCHEM_HEADERS = {"User-Agent": "NTDScoutDrugDiscovery/2.0 (research tool)"}


def _pubchem_get(url: str, timeout: float, retries: int = 1) -> httpx.Response:
    """GET with the header above, plus a short retry for transient 503s.
    Only 1 retry by default (not more): on hosts where PubChem is
    persistently blocked rather than transiently flaky, every extra retry
    here is pure added latency before the CIR fallback ever gets a turn."""
    resp = httpx.get(url, timeout=timeout, headers=_PUBCHEM_HEADERS)
    for attempt in range(retries):
        if resp.status_code not in (503, 429):
            break
        time.sleep(0.6 * (attempt + 1))
        resp = httpx.get(url, timeout=timeout, headers=_PUBCHEM_HEADERS)
    return resp


def _cir_get(identifier: str, representation: str) -> str | None:
    """Chemical Identifier Resolver (NCI CADD) fallback - a simple
    plain-text name/SMILES resolver, used when PubChem is unreachable."""
    try:
        encoded = urllib.parse.quote(identifier, safe="")
        resp = httpx.get(f"{CIR}/{encoded}/{representation}", timeout=15)
        if resp.status_code == 200 and resp.text.strip():
            return resp.text.strip().splitlines()[0].strip()
    except Exception:
        pass
    return None


def _clean_smiles_reply(text: str | None) -> str | None:
    text = (text or "").strip()
    return text.splitlines()[0].strip().strip("`").strip() if text else None


def _validate_smiles_guess(smiles: str | None, query: str, kind: str) -> str | None:
    """Never trust an LLM guess blindly: it must parse as a real molecule,
    and for a formula query specifically, the parsed molecule's actual
    formula (computed by RDKit, not claimed by the model) must match what
    was asked for - or it's discarded exactly like any other failed guess."""
    if not smiles:
        return None
    mol = Chem.MolFromSmiles(smiles)
    if mol is None:
        return None
    if kind == "molecular formula" and rdMolDescriptors.CalcMolFormula(mol) != query:
        return None
    return smiles


def _ai_name_candidates(query: str, kind: str) -> list[str]:
    """Ask the LLM for compound NAMES (not structures) matching {kind}
    {query}, most-likely first. Naming a compound is reliable recall for an
    LLM; recalling its EXACT SMILES from memory is not (confirmed: asked
    directly for Benznidazole's SMILES from its formula, it hallucinated a
    chlorine-containing structure that doesn't even match that formula).
    So the LLM's only job here is "what is this called" - the actual
    structure then comes from CIR (see _gemini_resolve_smiles), an
    authoritative resolver, not from the model's memory."""
    prompt = (
        f"In the context of drug discovery for Neglected Tropical Diseases "
        f"(Chagas disease, Leishmaniasis, Sleeping Sickness) - candidate/reference "
        f"drugs like Benznidazole, Nifurtimox, Miltefosine, and Fexinidazole, plus "
        f"general pharmaceutical/chemical compounds - list up to 3 well-known "
        f"compound NAMES that have {kind} {query}, most likely match first. Reply "
        f"with ONLY a comma-separated list of names, nothing else - no SMILES, no "
        f"explanation, no markdown."
    )
    try:
        from utils.llm import groq_text
        text = groq_text(prompt, max_tokens=100)
    except Exception:
        text = None
    if not text and _gemini is not None:
        try:
            from utils.llm import gemini_call
            resp = gemini_call(_gemini.generate_content, prompt)
            text = resp.text
        except Exception:
            text = None
    if not text:
        return []
    return [n.strip() for n in text.strip().splitlines()[0].split(",") if n.strip()][:3]


def _gemini_resolve_smiles(query: str, kind: str) -> str | None:
    """Identify a well-known compound by {kind} ("molecular formula" or
    "name") and return its SMILES.

    For a formula query: asks the LLM for candidate compound NAMES (see
    _ai_name_candidates - reliable recall), then resolves each one through
    CIR (already-proven-reliable, same resolver used for name/SMILES
    fallback below) until one's actual formula matches what was asked for.
    This is the general-purpose version of the hardcoded _KNOWN_COMPOUNDS
    lookup above - same principle (AI names it, a real resolver structures
    it, RDKit verifies it), just without needing a hand-verified entry
    first. Falls back to asking for a direct SMILES guess only if no
    candidate name resolves to a match.

    For a name query: same direct-SMILES-guess approach as before (there's
    no "verify against an authoritative resolver" step available here,
    since CIR already failed to resolve the name in the first place - see
    _pubchem_name_to_info).

    The result is NEVER trusted blindly - see _validate_smiles_guess - a
    bad or hallucinated guess just falls through to the normal error, it
    can't corrupt a run.

    Tries Groq first, Gemini second: Gemini's free tier caps at a mere 20
    requests/DAY (found the hard way when it silently broke this exact
    fallback, task3's GenAI scoring, and chat mid-session with a 429 every
    existing try/except swallowed as "no answer") - Groq's free tier is far
    more generous, so trying it first meaningfully cuts how often that
    daily cap is even touched. gemini_call (utils/llm.py) still wraps the
    Gemini attempt in a hard EXTERNAL timeout, since google.generativeai's
    own request_options timeout isn't trustworthy (see its docstring)."""
    if kind == "molecular formula":
        for name in _ai_name_candidates(query, kind):
            smiles = _validate_smiles_guess(_cir_get(name, "smiles"), query, kind)
            if smiles:
                return smiles
    # Domain-scoped, not a cold generic lookup: this app is exclusively
    # about Neglected Tropical Disease drug discovery (Chagas disease,
    # Leishmaniasis, Sleeping Sickness), so a formula/name typed here is
    # overwhelmingly likely to be one of that field's known reference
    # drugs. Found the hard way that a generic "what's the most well-known
    # compound with formula X" prompt made Gemini flatly deny any match
    # exists for Benznidazole's own formula (C12H12N4O3) despite
    # Benznidazole being exactly the kind of compound this app is built
    # around - giving it the actual domain to reason within (plus a couple
    # of concrete examples of the reasoning expected) turns this from cold
    # trivia recall into a much more targeted, reliable lookup.
    prompt = (
        f"In the context of drug discovery for Neglected Tropical Diseases "
        f"(Chagas disease, Leishmaniasis, Sleeping Sickness) - candidate/reference "
        f"drugs like Benznidazole (C12H12N4O3), Nifurtimox, Miltefosine, and "
        f"Fexinidazole, plus general pharmaceutical/chemical compounds - what is "
        f"the most well-known compound with {kind} {query}? Reply with ONLY its "
        f"canonical SMILES string on a single line - no name, no explanation, no "
        f"markdown, no code fence. If you are genuinely uncertain, still give your "
        f"single best-guess SMILES rather than refusing - this answer is always "
        f"validated against the real formula/structure afterward, so a wrong guess "
        f"is safely caught, not acted on blindly."
    )

    try:
        from utils.llm import groq_text
        smiles = _validate_smiles_guess(_clean_smiles_reply(groq_text(prompt)), query, kind)
        if smiles:
            return smiles
    except Exception:
        pass

    if _gemini is None:
        return None
    try:
        from utils.llm import gemini_call
        resp = gemini_call(_gemini.generate_content, prompt)
        return _validate_smiles_guess(_clean_smiles_reply(resp.text), query, kind)
    except Exception:
        return None

# ── Input-type detection ────────────────────────────────────────────────────

_FORMULA_RE = re.compile(r'^(?:[A-Z][a-z]?\d*)+$')
_AROMATIC_ATOMS = set('cnosp')   # lowercase SMILES aromatic ring atoms
_STRONG_SMILES  = set('=#@[]\\/%+-()')

def _looks_like_formula(s: str) -> bool:
    """Detect molecular formulas like C12H12N4O3 or C6H6."""
    if not s or not s[0].isupper():
        return False
    # No spaces, no aromatic lowercase letters
    if ' ' in s or any(c in _AROMATIC_ATOMS for c in s):
        return False
    return bool(_FORMULA_RE.match(s))


def _looks_like_smiles(s: str) -> bool:
    """
    Detect SMILES strings including aromatic notation (Cc1ccccc1, c1ccccc1, etc).
    Also catches Kekulé SMILES like C1=CC=CC=C1.
    Returns False for molecular formulas and drug names.
    """
    if not s or ' ' in s:
        return False
    # Already identified as formula → not SMILES
    if _looks_like_formula(s):
        return False
    # Strong SMILES punctuation
    if any(c in _STRONG_SMILES for c in s):
        return True
    # Aromatic ring SMILES: lowercase aromatic atom + ring-closure digit
    has_aromatic = any(c in _AROMATIC_ATOMS for c in s)
    has_digit    = any(c.isdigit() for c in s)
    if has_aromatic and has_digit:
        return True
    return False


# ── Public API ──────────────────────────────────────────────────────────────

def resolve_drug(drug_input: str) -> dict:
    """
    Accept a drug common name, SMILES string, or molecular formula.
    Returns a dict including: smiles, name, formula, cid, sdf_3d, svg_b64,
    mw, logp, hbd, hba, tpsa, rotatable_bonds, lipinski_pass, lipinski (full dict).
    """
    s = drug_input.strip()
    if not s:
        raise RuntimeError("Drug input is empty.")

    smiles = None
    name   = s
    cid    = None
    formula = None
    identified_from = "name"

    known = _KNOWN_COMPOUNDS.get(s.lower()) or _KNOWN_COMPOUNDS_BY_FORMULA.get(s)
    if known:
        identified_from = "formula" if s == known["formula"] else "name"
        smiles, name, formula = known["smiles"], known["name"], known["formula"]

    elif _looks_like_formula(s):
        identified_from = "formula"
        info = _pubchem_formula_to_info(s)
        smiles  = info["smiles"]
        name    = info.get("name") or s
        cid     = info.get("cid")
        formula = info.get("formula") or s

    elif _looks_like_smiles(s):
        identified_from = "smiles"
        smiles = s
        try:
            info = _pubchem_smiles_to_info(smiles)
            if info.get("name"):
                name = info["name"]
            cid = info.get("cid")
            formula = info.get("formula")
        except Exception:
            pass  # Name identification optional — 3D still works

    else:
        info   = _pubchem_name_to_info(s)
        smiles = info["smiles"]
        cid    = info.get("cid")

    if not smiles:
        raise RuntimeError(f"Could not resolve '{s}' to a SMILES string.")

    mol = Chem.MolFromSmiles(smiles)
    if mol is None:
        raise RuntimeError(f"Invalid SMILES '{smiles}' from input '{s}'.")

    canon_smiles = Chem.MolToSmiles(mol)
    if not formula:
        formula = rdMolDescriptors.CalcMolFormula(mol)

    sdf_3d  = _smiles_to_3d_sdf(canon_smiles)
    svg_b64 = _mol_to_svg_b64(mol)
    lip     = _lipinski(mol)

    return {
        "smiles":            canon_smiles,
        "name":              name,
        "cid":               cid,
        "formula":           formula,
        "identified_from":   identified_from,
        "sdf_3d":            sdf_3d,
        "svg_b64":           svg_b64,
        "lipinski":          lip,
        # Flat copies for convenience
        "mw":                lip["mw"],
        "logp":              lip["logp"],
        "hbd":               lip["hbd"],
        "hba":               lip["hba"],
        "tpsa":              lip["tpsa"],
        "rotatable_bonds":   lip["rotatable_bonds"],
        "lipinski_pass":     lip["lipinski_pass"],
        "veber_pass":        lip["veber_pass"],
    }


# ── PubChem helpers ─────────────────────────────────────────────────────────

def _pubchem_name_to_info(name: str) -> dict:
    encoded = urllib.parse.quote(name)
    url = (f"{PUBCHEM}/compound/name/{encoded}"
           "/property/IsomericSMILES,CanonicalSMILES,IUPACName,MolecularFormula/JSON")
    resp = _pubchem_get(url, timeout=20)
    if resp.status_code == 200:
        props = resp.json()["PropertyTable"]["Properties"][0]
        # PubChem sometimes returns "SMILES" instead of "IsomericSMILES"/"CanonicalSMILES"
        smiles = (props.get("IsomericSMILES") or props.get("CanonicalSMILES")
                  or props.get("SMILES") or props.get("ConnectivitySMILES") or "")
        if smiles:
            return {
                "smiles":  smiles,
                "cid":     str(props.get("CID", "")),
                "formula": props.get("MolecularFormula", ""),
            }
    # PubChem had nothing, or is blocking/throttling this host - try CIR.
    smiles = _cir_get(name, "smiles")
    if smiles:
        return {"smiles": smiles, "cid": "", "formula": _cir_get(name, "formula") or ""}
    # CIR's own database doesn't have it either (obscure/misspelled/brand
    # name) - last resort, same pattern as formula resolution: ask Gemini.
    smiles = _gemini_resolve_smiles(name, "name")
    if smiles:
        return {"smiles": smiles, "cid": "", "formula": _cir_get(smiles, "formula") or ""}
    raise RuntimeError(
        f"Could not resolve '{name}' via PubChem, the fallback resolver, or the AI fallback. "
        "Try a SMILES string or molecular formula instead."
    )


def _pubchem_smiles_to_info(smiles: str) -> dict:
    """SMILES → reverse lookup: identify name + formula (PubChem, falling
    back to CIR). Best-effort - callers already treat failure as non-fatal."""
    encoded = urllib.parse.quote(smiles)
    url = (f"{PUBCHEM}/compound/smiles/{encoded}"
           "/property/IUPACName,MolecularFormula,MolecularWeight/JSON")
    resp = _pubchem_get(url, timeout=15)
    if resp.status_code == 200:
        props = resp.json().get("PropertyTable", {}).get("Properties", [{}])[0]
        if props:
            return {
                "name":    props.get("IUPACName", ""),
                "cid":     str(props.get("CID", "")),
                "formula": props.get("MolecularFormula", ""),
            }
    name = _cir_get(smiles, "iupac_name")
    formula = _cir_get(smiles, "formula")
    return {"name": name or "", "cid": "", "formula": formula or ""} if (name or formula) else {}


def _pubchem_formula_to_info(formula: str) -> dict:
    """Molecular formula → PubChem formula search → first compound. Falls
    back to Gemini when PubChem is unreachable - CIR can't help here (see
    _gemini_resolve_smiles's docstring for why)."""
    encoded = urllib.parse.quote(formula)
    url = (f"{PUBCHEM}/compound/fastformula/{encoded}"
           "/property/IsomericSMILES,IUPACName,MolecularFormula/JSON")
    resp = _pubchem_get(url, timeout=20)
    if resp.status_code == 200:
        props = resp.json()["PropertyTable"]["Properties"][0]
        # PubChem formula search returns "SMILES" not "IsomericSMILES"
        smiles = props.get("IsomericSMILES") or props.get("SMILES") or ""
        if smiles:
            return {
                "smiles":  smiles,
                "name":    props.get("IUPACName", formula),
                "cid":     str(props.get("CID", "")),
                "formula": props.get("MolecularFormula", formula),
            }
    smiles = _gemini_resolve_smiles(formula, "molecular formula")
    if smiles:
        return {
            "smiles":  smiles,
            "name":    _cir_get(smiles, "iupac_name") or formula,
            "cid":     "",
            "formula": formula,
        }
    raise RuntimeError(
        f"Could not resolve formula '{formula}' via PubChem or the AI fallback. "
        "Try the drug's name or a SMILES string instead."
    )


# ── RDKit helpers ───────────────────────────────────────────────────────────

def _smiles_to_3d_sdf(smiles: str) -> str:
    """Generate an MMFF-optimised 3D SDF block from a SMILES string using RDKit."""
    from rdkit.Chem import AllChem
    mol = Chem.MolFromSmiles(smiles)
    if mol is None:
        return ""
    mol_h = Chem.AddHs(mol)
    params = AllChem.ETKDGv3()
    params.randomSeed = 0xF00D
    rc = AllChem.EmbedMolecule(mol_h, params)
    if rc != 0:
        # Fallback to random coords
        AllChem.EmbedMolecule(mol_h, randomSeed=42)
    try:
        AllChem.MMFFOptimizeMolecule(mol_h, maxIters=2000)
    except Exception:
        pass
    mol_noh = Chem.RemoveHs(mol_h)
    return Chem.MolToMolBlock(mol_noh)


# Keep old name as alias so other callers don't break
smiles_to_sdf = _smiles_to_3d_sdf


def _mol_to_svg_b64(mol) -> str:
    from rdkit.Chem import AllChem
    AllChem.Compute2DCoords(mol)
    drawer = rdMolDraw2D.MolDraw2DSVG(300, 200)
    drawer.drawOptions().addStereoAnnotation = True
    drawer.DrawMolecule(mol)
    drawer.FinishDrawing()
    svg = drawer.GetDrawingText()
    return base64.b64encode(svg.encode()).decode()


def _lipinski(mol) -> dict:
    mw   = Descriptors.MolWt(mol)
    logp = Descriptors.MolLogP(mol)
    hbd  = rdMolDescriptors.CalcNumHBD(mol)
    hba  = rdMolDescriptors.CalcNumHBA(mol)
    tpsa = Descriptors.TPSA(mol)
    rot  = rdMolDescriptors.CalcNumRotatableBonds(mol)
    violations = sum([mw > 500, logp > 5, hbd > 5, hba > 10])
    return {
        "mw":               round(mw, 2),
        "logp":             round(logp, 2),
        "hbd":              hbd,
        "hba":              hba,
        "tpsa":             round(tpsa, 2),
        "rotatable_bonds":  rot,
        "violations":       violations,
        "lipinski_pass":    violations == 0,
        "veber_pass":       tpsa <= 140 and rot <= 10,
    }
