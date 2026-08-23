"""Task 3 - Binding Affinity: train on ChEMBL data, predict for the user's specific drug."""
import json
from pathlib import Path

import joblib
import numpy as np

from utils.binding_activity import predict_activity
from utils.chembl import fetch_chembl_ic50, label_compounds
from utils.featurize import featurize_batch

MODELS_DIR = Path(__file__).parent.parent / "models"
MODELS_DIR.mkdir(exist_ok=True)


def _activity_context(session: dict):
    """Gather the protein + pocket context task3 needs to make the active-
    probability structure-aware: the top binding pocket (task2), the protein's
    mean pLDDT (task1) and the drug's Lipinski/physchem props (task1)."""
    t1 = session["tasks"].get("1", {}).get("result") or {}
    t2 = session["tasks"].get("2", {}).get("result") or {}
    pockets = t2.get("pockets") or []
    top_pocket = pockets[0] if pockets else None  # task2 ranks pockets best-first
    protein_plddt = t1.get("protein_mean_plddt")
    lipinski = (t1.get("drug") or {}).get("lipinski") or {}
    return top_pocket, protein_plddt, lipinski

CHEMBL_IDS = {
    "Cruzain": "CHEMBL3563",
    "TcTryR": "CHEMBL5131",
    "TbTryR": "CHEMBL1837",
    "LiTryR": "CHEMBL1944501",
    "LmPTR1": "CHEMBL6194",
}


class XGBFocalWrapper:
    def __init__(self, bst):
        self._bst = bst

    def predict_proba(self, X):
        import xgboost as _xgb
        dm = _xgb.DMatrix(X)
        raw = self._bst.predict(dm)
        prob = 1 / (1 + np.exp(-raw))
        return np.column_stack([1 - prob, prob])


_REF_CACHE: dict = {}


def _reference_bundle(chembl_id: str, target: str, ic50_cutoff: float):
    key = (target, chembl_id, float(ic50_cutoff))
    hit = _REF_CACHE.get(key)
    if hit is not None:
        return hit

    records = fetch_chembl_ic50(chembl_id)
    labeled = label_compounds(records, ic50_cutoff_active=ic50_cutoff)
    if len(labeled) < 10:
        return None

    ref_smiles = [c["smiles"] for c in labeled]
    ref_labels = np.array([c["label"] for c in labeled])
    X_ref, valid_idx = featurize_batch(ref_smiles)
    y_ref = ref_labels[valid_idx]
    ref_meta = [labeled[i] for i in valid_idx]
    valid_ref_smiles = [ref_smiles[i] for i in valid_idx]

    models = _load_or_train(X_ref, y_ref, target)

    stacks = [np.asarray(m.predict_proba(X_ref))[:, 1] for m in models.values()]
    ref_probs = [float(p) for p in np.mean(stacks, axis=0)] if stacks else []

    bundle = {"X_ref": X_ref, "y_ref": y_ref, "ref_meta": ref_meta,
              "valid_ref_smiles": valid_ref_smiles, "models": models,
              "ref_probs": ref_probs}
    _REF_CACHE[key] = bundle
    return bundle


def run(session: dict) -> dict:
    params = session["params"]
    chembl_id = params.get("chembl_id") or CHEMBL_IDS.get(params.get("target", ""))
    target = params.get("target", "unknown")
    ic50_cutoff = params.get("ic50_cutoff", 10000)

    # Drug can come from task1 result OR from a re-test override in params
    override_smiles = params.get("override_drug_smiles", "")
    if override_smiles:
        drug_smiles = override_smiles
        drug_name = params.get("drug_input") or "Re-test Drug"
    else:
        task1_result = session["tasks"].get("1", {}).get("result") or {}
        drug_info = task1_result.get("drug", {})
        drug_smiles = drug_info.get("smiles", "")
        drug_name = params.get("drug_input") or drug_info.get("name", "Drug")

    if not drug_smiles:
        raise RuntimeError("No drug SMILES available from Task 1.")

    if not chembl_id:
        # No ChEMBL data for this target — just featurize and score with generic model
        return _predict_without_chembl(drug_smiles, drug_name, target, session)

    bundle = _reference_bundle(chembl_id, target, ic50_cutoff)
    if bundle is None:
        return _predict_without_chembl(drug_smiles, drug_name, target, session)
    y_ref = bundle["y_ref"]
    ref_meta = bundle["ref_meta"]
    valid_ref_smiles = bundle["valid_ref_smiles"]
    models = bundle["models"]
    ref_probs = bundle["ref_probs"]

    X_drug, drug_valid = featurize_batch([drug_smiles])
    if len(drug_valid) == 0:
        raise RuntimeError(f"Could not featurize drug SMILES: {drug_smiles}")
    x_drug = X_drug[0]
    drug_probs = {
        name: round(float(model.predict_proba(x_drug.reshape(1, -1))[0][1]), 4)
        for name, model in models.items()
    }

    qsar_ensemble = round(float(np.mean(list(drug_probs.values()))), 4)

    rank_vs_known = int(np.sum(np.array(ref_probs) > qsar_ensemble)) + 1

    # Corrected, structure-aware active probability: combine the ligand QSAR
    # with the actual pocket's druggability, RDKit QED drug-likeness and a
    # GenAI scientific refinement (see utils/binding_activity.py). Uses the
    # protein, drug AND pocket - unlike the old ligand-only number.
    top_pocket, protein_plddt, lipinski = _activity_context(session)
    activity = predict_activity(
        drug_smiles=drug_smiles, drug_name=drug_name, target=target,
        qsar_prob=qsar_ensemble, pocket=top_pocket,
        protein_plddt=protein_plddt, lipinski=lipinski,
    )
    ensemble_prob = activity["probability"]
    predicted_active = ensemble_prob >= 0.5
    percentile = round((1 - rank_vs_known / len(ref_probs)) * 100, 1) if ref_probs else 50.0

    # Top 10 reference compounds by predicted activity (for recommendation panel)
    _combined = sorted(zip(ref_probs, valid_ref_smiles, ref_meta), key=lambda x: -x[0])
    top_references = [
        {
            "name": m.get("chembl_id", f"Ref-{i+1}"),
            "smiles": s,
            "prob": round(float(p), 3),
            "ic50_nm": m.get("ic50"),
        }
        for i, (p, s, m) in enumerate(_combined[:10])
    ]

    # Find top active for comparison chart
    top_ref = None
    if ref_probs:
        best_idx = int(np.argmax(ref_probs))
        top_ref = {
            "name": ref_meta[best_idx].get("chembl_id", "Best known active"),
            "prob": round(float(ref_probs[best_idx]), 4),
            "ic50_nm": ref_meta[best_idx].get("ic50"),
        }

    return {
        "drug_name": drug_name,
        "drug_smiles": drug_smiles,
        "ensemble_prob": ensemble_prob,
        "predicted_active": predicted_active,
        "qsar_ensemble": qsar_ensemble,
        "activity_components": activity["components"],
        "activity_rationale": activity["rationale"],
        "activity_method": activity["method"],
        "model_probs": drug_probs,
        "rank_vs_known": rank_vs_known,
        "n_reference_compounds": len(ref_probs),
        "percentile_vs_known": percentile,
        "active_rate_reference": round(float(y_ref.mean()), 4),
        "chembl_id": chembl_id,
        "ic50_cutoff_nm": ic50_cutoff,
        "top_reference": top_ref,
        "active_ref_count": int(y_ref.sum()),
        "inactive_ref_count": int((y_ref == 0).sum()),
        "top_references": top_references,
    }


def _predict_without_chembl(drug_smiles: str, drug_name: str, target: str, session: dict) -> dict:
    X, valid = featurize_batch([drug_smiles])
    if len(valid) == 0:
        raise RuntimeError(f"Could not featurize drug SMILES: {drug_smiles}")
    # No ChEMBL bioactivity data for this target, but we can still give a real,
    # structure-aware estimate from the pocket druggability + drug-likeness
    # (+ GenAI), instead of the old None. Uses the protein, drug AND pocket.
    top_pocket, protein_plddt, lipinski = _activity_context(session)
    activity = predict_activity(
        drug_smiles=drug_smiles, drug_name=drug_name, target=target,
        qsar_prob=None, pocket=top_pocket,
        protein_plddt=protein_plddt, lipinski=lipinski,
    )
    return {
        "drug_name": drug_name,
        "drug_smiles": drug_smiles,
        "ensemble_prob": activity["probability"],
        "predicted_active": activity["probability"] >= 0.5,
        "qsar_ensemble": None,
        "activity_components": activity["components"],
        "activity_rationale": activity["rationale"],
        "activity_method": activity["method"],
        "model_probs": {},
        "rank_vs_known": None,
        "n_reference_compounds": 0,
        "percentile_vs_known": None,
        "active_rate_reference": None,
        "chembl_id": None,
        "ic50_cutoff_nm": None,
        "no_reference_data": True,
        "top_references": [],
    }


def _load_or_train(X: np.ndarray, y: np.ndarray, target: str) -> dict:
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.calibration import CalibratedClassifierCV
    from sklearn.model_selection import train_test_split
    import xgboost as xgb
    import lightgbm as lgb
    from imblearn.over_sampling import BorderlineSMOTE

    # scikit-learn 1.6 removed CalibratedClassifierCV(estimator, cv="prefit")
    # (the pinned version here is 1.9.0) in favor of wrapping the already-
    # fitted estimator in FrozenEstimator instead - found the hard way when
    # this whole live-training fallback turned out to have been broken
    # since day one (every call raised immediately, so it only ever
    # surfaced for a target with no bundled .pkl files to fall back to).
    # sklearn.frozen didn't exist before 1.6, so this can't be imported
    # unconditionally without breaking on an older sklearn - fall back to
    # the old cv="prefit" call if FrozenEstimator isn't available.
    try:
        from sklearn.frozen import FrozenEstimator
        def _calibrate(fitted_estimator, X_val, y_val):
            return CalibratedClassifierCV(FrozenEstimator(fitted_estimator)).fit(X_val, y_val)
    except ImportError:
        def _calibrate(fitted_estimator, X_val, y_val):
            return CalibratedClassifierCV(fitted_estimator, cv="prefit").fit(X_val, y_val)

    safe = target.replace(" ", "_").replace("(", "").replace(")", "").lower()
    paths = {
        "rf": MODELS_DIR / f"{safe}_rf.pkl",
        "xgb": MODELS_DIR / f"{safe}_xgb.pkl",
        "lgb_bsmote": MODELS_DIR / f"{safe}_lgb_bsmote.pkl",
    }

    loaded = {}
    missing = []
    for name, path in paths.items():
        if path.exists() and path.stat().st_size > 100:
            try:
                loaded[name] = joblib.load(path)
            except Exception:
                path.unlink(missing_ok=True)
                missing.append(name)
        else:
            if path.exists():
                path.unlink(missing_ok=True)
            missing.append(name)

    if missing and len(X) >= 20:
        X_tr, X_val, y_tr, y_val = train_test_split(
            X, y, test_size=0.2, random_state=42,
            stratify=y if y.sum() >= 2 else None
        )
        scale_pos = float((y_tr == 0).sum()) / max(float((y_tr == 1).sum()), 1)

        if "rf" in missing:
            rf = RandomForestClassifier(n_estimators=200, class_weight="balanced", random_state=42, n_jobs=-1)
            rf.fit(X_tr, y_tr)
            loaded["rf"] = _calibrate(rf, X_val, y_val)
            joblib.dump(loaded["rf"], paths["rf"])

        if "xgb" in missing:
            xgb_m = xgb.XGBClassifier(
                n_estimators=200, scale_pos_weight=scale_pos,
                eval_metric="logloss", random_state=42, verbosity=0
            )
            xgb_m.fit(X_tr, y_tr)
            loaded["xgb"] = _calibrate(xgb_m, X_val, y_val)
            joblib.dump(loaded["xgb"], paths["xgb"])

        if "lgb_bsmote" in missing:
            try:
                X_res, y_res = BorderlineSMOTE(random_state=42).fit_resample(X_tr, y_tr)
            except ValueError:
                X_res, y_res = X_tr, y_tr
            lgb_b = lgb.LGBMClassifier(n_estimators=200, random_state=42, verbosity=-1)
            lgb_b.fit(X_res, y_res)
            loaded["lgb_bsmote"] = _calibrate(lgb_b, X_val, y_val)
            joblib.dump(loaded["lgb_bsmote"], paths["lgb_bsmote"])

    return loaded
