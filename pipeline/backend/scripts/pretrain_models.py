"""Pre-trains/caches task3's per-target ML models AND their underlying
ChEMBL reference data at Docker BUILD time, for every ChEMBL-backed target
(currently Cruzain and LmPTR1 - see routes/pipeline.py's TARGETS).

Why this exists: Cloud Run's filesystem is ephemeral (wiped on every cold
start), so neither of task3's two "fetch/train once, cache to disk"
mechanisms (pipeline.task3._load_or_train for the ML models,
utils.chembl.fetch_chembl_ic50's disk cache for the raw ChEMBL activity
data) ever actually pays off there on its own - a fresh container has to
redo both from scratch. That's true even for Cruzain, whose ML models ARE
already bundled: _reference_bundle() still always needs the raw ChEMBL
data too (to rank the drug against known reference compounds), so the
models being cached was never enough by itself. Together these made task3
look hung on a cold container. Running this once here, during the image
build, bakes both results into the image layer itself, so every deployed
container starts with them already on disk - paid once per deploy instead
of once per cold start.

Reuses pipeline.task3._reference_bundle() directly (not a reimplementation)
so this is guaranteed to produce exactly what a live run would have
produced, trained with the same library versions that will load it.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

from pipeline.task3 import _reference_bundle  # noqa: E402

# (target name, chembl id, ic50 cutoff) - cutoff matches the "balanced"
# stringency default (see routes/pipeline.py's STRINGENCY_MAP). Neither
# cache is cutoff-specific - both _load_or_train() and the ChEMBL disk
# cache reuse whatever's on disk regardless of which cutoff asked for it -
# so this just needs to match the convention Cruzain's already-bundled
# models were trained under. Cruzain is listed here too even though its
# models are already bundled, purely to warm its ChEMBL data cache.
TARGETS_TO_PRETRAIN = [
    ("Cruzain", "CHEMBL3563", 10000),
    ("LmPTR1", "CHEMBL6194", 10000),
]

if __name__ == "__main__":
    for target, chembl_id, cutoff in TARGETS_TO_PRETRAIN:
        print(f"[pretrain] {target} ({chembl_id}, ic50_cutoff={cutoff})...", flush=True)
        try:
            bundle = _reference_bundle(chembl_id, target, cutoff)
        except Exception as e:
            # Never fail the build over this - a target that couldn't be
            # pre-cached just falls back to live training at request time,
            # exactly like it does today. Slower, not broken.
            print(f"[pretrain] {target}: failed ({e}) - will fall back to live training at runtime", flush=True)
            continue
        if bundle is None:
            print(f"[pretrain] {target}: insufficient ChEMBL data, skipping", flush=True)
        else:
            print(f"[pretrain] {target}: done, models cached to backend/models/", flush=True)
