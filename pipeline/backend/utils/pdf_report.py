"""pdf_report.py — GenAI-narrated PDF report for a completed pipeline run.

Combines the real task1-4 results already stored in the session with real
3D-viewer screenshots captured client-side (protein+pockets, drug), plus a
Gemini-written plain-English narrative of what the pipeline did and found.
Both the screenshots and the narrative are best-effort: either missing still
yields a fully-rendered PDF from the structured data alone.
"""
import base64
import io

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    HRFlowable, Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle,
)

_STYLES = getSampleStyleSheet()
_TITLE = ParagraphStyle("NTDTitle", parent=_STYLES["Title"], fontSize=20, spaceAfter=4)
_SUBTITLE = ParagraphStyle("NTDSubtitle", parent=_STYLES["Normal"], fontSize=11,
                           textColor=colors.HexColor("#4a5568"), alignment=TA_CENTER, spaceAfter=16)
_H2 = ParagraphStyle("NTDH2", parent=_STYLES["Heading2"], fontSize=14, spaceBefore=14, spaceAfter=6,
                     textColor=colors.HexColor("#0b3d91"))
_BODY = ParagraphStyle("NTDBody", parent=_STYLES["Normal"], fontSize=10, leading=15)
_MONO = ParagraphStyle("NTDMono", parent=_BODY, fontName="Courier", fontSize=8, leading=11,
                       backColor=colors.HexColor("#f7fafc"))
_NARRATIVE = ParagraphStyle("NTDNarrative", parent=_STYLES["Normal"], fontSize=10.5, leading=16,
                            textColor=colors.HexColor("#1a202c"), backColor=colors.HexColor("#f0f7ff"),
                            borderPadding=10, borderColor=colors.HexColor("#bcd8ff"), borderWidth=1)
_CAPTION = ParagraphStyle("NTDCaption", parent=_STYLES["Normal"], fontSize=8.5,
                          textColor=colors.HexColor("#718096"), alignment=TA_CENTER, spaceAfter=10)


def _decode_data_uri(data_uri):
    """'data:image/png;base64,...' -> BytesIO PNG buffer, or None on any failure
    (missing image, malformed input, truncated capture) - never raises."""
    if not data_uri or "," not in data_uri:
        return None
    try:
        _, b64data = data_uri.split(",", 1)
        return io.BytesIO(base64.b64decode(b64data))
    except Exception:
        return None


def _fmt(v, suffix="", digits=None, fallback="N/A"):
    if v is None:
        return fallback
    if digits is not None and isinstance(v, (int, float)):
        return f"{v:.{digits}f}{suffix}"
    return f"{v}{suffix}"


def _safe(d, key, fallback):
    v = d.get(key)
    return fallback if v is None else v


def _table_style():
    return TableStyle([
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0b3d91")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
    ])


def _generate_narrative(params, t2, t3, t4):
    """Ask Gemini for a plain-English 'what we did / what we found' account.
    Returns None (soft failure) on any error/timeout/missing quota - the rest
    of the PDF still renders fully from structured data regardless."""
    try:
        from utils.llm import _gemini
        if _gemini is None:
            return None

        target = params.get("target", "Unknown")
        drug = params.get("drug_input", "Unknown")
        pockets = t2.get("pockets") or []
        n_pockets = t2.get("n_pockets", len(pockets))
        top_pocket = pockets[0] if pockets else {}
        top_plddt = top_pocket.get("plddt_mean")
        top_drug_score = top_pocket.get("druggability_score")
        admet = t4.get("admet") or {}
        mw = admet.get("mw")
        logp = admet.get("logp")
        lipinski_txt = "pass" if admet.get("lipinski_pass") else "fail"
        pains_txt = "an alert" if admet.get("pains_flag") else "clean"
        verdict = t4.get("verdict", "uncertain")
        verdict_reason = t4.get("verdict_reason", "")
        ensemble_prob = t3.get("ensemble_prob")
        activity_method = t3.get("activity_method", "ligand + pocket + drug-likeness pooling")

        top_pocket_line = ""
        if top_pocket:
            plddt_txt = _fmt(top_plddt, digits=0)
            score_txt = _fmt(top_drug_score, digits=0)
            top_pocket_line = (
                f" The top pocket has a mean pLDDT confidence of {plddt_txt}% "
                f"and a druggability score of {score_txt}/100."
            )
        prob_txt = _fmt(ensemble_prob, digits=2)
        mw_txt = _fmt(mw)
        logp_txt = _fmt(logp)

        prompt = (
            "Write a plain-English narrative (4-6 sentences, flowing prose, no headers, "
            "no bullet points, no markdown) for a drug-discovery pipeline report. Describe "
            "BOTH what the pipeline computationally did AND what it found, as if explaining "
            "it to a researcher reading the report for the first time. Be specific about the "
            "numbers given below.\n\n"
            f"Target protein: {target}\n"
            f"Drug candidate: {drug}\n"
            f"Step 1 (binding pocket detection): {n_pockets} pocket(s) were detected on the "
            f"AlphaFold structure via pLDDT-weighted DBSCAN clustering.{top_pocket_line}\n"
            "Step 2 (docking placement): a geometric binding pose was placed at the "
            "pLDDT-weighted pocket centroid (a soft-weighted approximation, not full "
            "molecular docking).\n"
            f"Step 3 (affinity prediction): the structure-aware active-probability estimate "
            f"is {prob_txt}, computed via {activity_method}.\n"
            f"Step 4 (ADMET/safety screening): molecular weight {mw_txt}, LogP {logp_txt}, "
            f"Lipinski rule-of-five {lipinski_txt}, PAINS screen {pains_txt}.\n"
            f"Final verdict: {verdict}. Reason given: {verdict_reason}\n\n"
            "Write it as flowing prose suitable for a lab notebook or report."
        )
        resp = _gemini.generate_content(prompt, request_options={"timeout": 12})
        text = (resp.text or "").strip()
        return text or None
    except Exception:
        return None


def build_pdf_report(session: dict, protein_image_data_uri=None, drug_image_data_uri=None) -> bytes:
    """Build the full PDF report for a run and return raw PDF bytes."""
    params = session.get("params", {})
    t2 = session["tasks"].get("2", {}).get("result") or {}
    t3 = session["tasks"].get("3", {}).get("result") or {}
    t4 = session["tasks"].get("4", {}).get("result") or {}
    admet = t4.get("admet") or {}

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=LETTER,
        topMargin=0.6 * inch, bottomMargin=0.6 * inch,
        leftMargin=0.7 * inch, rightMargin=0.7 * inch,
    )
    story = []

    story.append(Paragraph("NTD Scout &mdash; Drug Discovery Report", _TITLE))
    story.append(Paragraph(
        f"Target: <b>{params.get('target', 'N/A')}</b> &nbsp;|&nbsp; "
        f"Drug: <b>{params.get('drug_input', 'N/A')}</b> &nbsp;|&nbsp; "
        f"Confidence mode: {params.get('confidence_mode', 'N/A')}",
        _SUBTITLE,
    ))
    story.append(HRFlowable(width="100%", color=colors.HexColor("#cbd5e0"), thickness=1))

    verdict = t4.get("verdict", "Pending")
    verdict_conf = t4.get("verdict_confidence", "")
    verdict_color = {
        "promising": colors.HexColor("#0f9d58"),
        "not-recommended": colors.HexColor("#d93025"),
    }.get(verdict, colors.HexColor("#f9a825"))
    verdict_style = ParagraphStyle("NTDVerdict", parent=_H2, textColor=verdict_color, spaceBefore=10)
    story.append(Paragraph(
        f"Verdict: {str(verdict).replace('-', ' ').title()} ({verdict_conf} confidence)", verdict_style
    ))
    if t4.get("verdict_reason"):
        story.append(Paragraph(t4["verdict_reason"], _BODY))

    narrative = _generate_narrative(params, t2, t3, t4)
    story.append(Paragraph("AI Analysis", _H2))
    if narrative:
        story.append(Paragraph(narrative, _NARRATIVE))
    else:
        for line in (t4.get("summary") or ["No summary available."]):
            story.append(Paragraph(f"&bull; {line}", _BODY))
    story.append(Spacer(1, 8))

    # ── Binding pocket section + real protein/pocket screenshot ──
    story.append(Paragraph("Binding Pocket Analysis", _H2))
    pockets = t2.get("pockets") or []
    n_pockets = t2.get("n_pockets", len(pockets))
    story.append(Paragraph(
        f"{n_pockets} pocket(s) detected, {t2.get('n_phantom', 0)} flagged as phantom (low-confidence).",
        _BODY,
    ))
    prot_img_buf = _decode_data_uri(protein_image_data_uri)
    if prot_img_buf:
        try:
            img = Image(prot_img_buf, width=4.5 * inch, height=3.2 * inch)
            img.hAlign = "CENTER"
            story.append(Spacer(1, 6))
            story.append(img)
            story.append(Paragraph(
                "Protein structure with detected binding pocket(s) (AlphaFold, pLDDT-colored)", _CAPTION
            ))
        except Exception:
            pass
    if pockets:
        top = pockets[0]
        score = top.get("druggability_score")
        rows = [
            ["Property", "Value"],
            ["Top pocket pLDDT (mean)", _fmt(top.get("plddt_mean"), "%", 1)],
            ["Druggability score", _fmt(score, "/100", 1)],
            ["Residue count", _fmt(top.get("size"))],
            ["Phantom pocket", "Yes" if top.get("is_phantom") else "No"],
        ]
        tbl = Table(rows, colWidths=[2.5 * inch, 3 * inch])
        tbl.setStyle(_table_style())
        story.append(Spacer(1, 6))
        story.append(tbl)
    box = t2.get("docking_box") or {}
    if box.get("vina_config_text"):
        story.append(Spacer(1, 6))
        story.append(Paragraph("Docking Box (AutoDock Vina config)", _BODY))
        story.append(Paragraph(box["vina_config_text"].replace("\n", "<br/>"), _MONO))

    # ── Drug + affinity section ──
    story.append(Paragraph("Drug Candidate &amp; Affinity Prediction", _H2))
    drug_img_buf = _decode_data_uri(drug_image_data_uri)
    if drug_img_buf:
        try:
            img = Image(drug_img_buf, width=3.2 * inch, height=2.6 * inch)
            img.hAlign = "CENTER"
            story.append(img)
            story.append(Paragraph(
                f"3D structure of {params.get('drug_input', 'the drug candidate')}", _CAPTION
            ))
        except Exception:
            pass
    prob = t3.get("ensemble_prob")
    if prob is not None:
        rows = [
            ["Metric", "Value"],
            ["Active probability (ensemble)", _fmt(prob, digits=3)],
            ["Predicted", "Active" if t3.get("predicted_active") else "Inactive"],
            ["Rank vs known compounds",
             f"#{t3.get('rank_vs_known', 'N/A')} of {t3.get('n_reference_compounds', 0)}"],
            ["Method", t3.get("activity_method", "N/A")],
        ]
        tbl = Table(rows, colWidths=[2.5 * inch, 3.5 * inch])
        tbl.setStyle(_table_style())
        story.append(Spacer(1, 6))
        story.append(tbl)
        if t3.get("activity_rationale"):
            story.append(Spacer(1, 4))
            story.append(Paragraph(t3["activity_rationale"], _BODY))
    else:
        story.append(Paragraph(t3.get("note", "Affinity prediction not available for this target."), _BODY))

    # ── ADMET / safety ──
    story.append(Paragraph("ADMET &amp; Safety Screening", _H2))
    rows = [
        ["Property", "Value", "Assessment"],
        ["Molecular Weight", _fmt(admet.get("mw"), " Da"), "Pass" if _safe(admet, "mw", 999) <= 500 else "Fail"],
        ["LogP", _fmt(admet.get("logp")), "Pass" if _safe(admet, "logp", 999) <= 5 else "Fail"],
        ["H-Bond Donors", _fmt(admet.get("hbd")), "Pass" if _safe(admet, "hbd", 99) <= 5 else "Fail"],
        ["H-Bond Acceptors", _fmt(admet.get("hba")), "Pass" if _safe(admet, "hba", 99) <= 10 else "Fail"],
        ["TPSA", _fmt(admet.get("tpsa"), " A^2"), "Pass" if _safe(admet, "tpsa", 999) <= 140 else "Fail"],
        ["Rotatable Bonds", _fmt(admet.get("rotatable_bonds")),
         "Pass" if _safe(admet, "rotatable_bonds", 99) <= 10 else "Fail"],
        ["GI Absorption", _fmt(admet.get("gi_absorption")), "-"],
        ["BBB Penetrant", "Yes" if admet.get("bbb_penetrant") else "No", "-"],
        ["PAINS Alert", "Yes" if admet.get("pains_flag") else "No",
         "Fail" if admet.get("pains_flag") else "Pass"],
    ]
    tbl = Table(rows, colWidths=[2 * inch, 2 * inch, 1.3 * inch])
    tbl.setStyle(_table_style())
    story.append(Spacer(1, 6))
    story.append(tbl)
    flags = admet.get("flags") or []
    if flags:
        story.append(Spacer(1, 6))
        for f in flags:
            story.append(Paragraph(f"&bull; {f}", _BODY))

    story.append(Spacer(1, 16))
    story.append(HRFlowable(width="100%", color=colors.HexColor("#cbd5e0"), thickness=1))
    story.append(Paragraph(
        "Generated by NTD Scout &middot; AlphaFold pLDDT &middot; ChEMBL IC50 &middot; RDKit ADMET &middot; "
        "XGBoost + LightGBM ensemble &middot; Gemini AI",
        _CAPTION,
    ))

    doc.build(story)
    return buf.getvalue()
