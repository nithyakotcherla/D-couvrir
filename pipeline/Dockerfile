# Cloud Run image for the NTD Scout pipeline (FastAPI backend + the
# frontend.html it serves itself from "/" - see backend/main.py).
# 3.12, not 3.11: backend/requirements.txt pins numpy==2.5.1, which requires
# Python >=3.12 - that freeze must have been taken from a newer local
# interpreter than the 3.11 venv checked into pipeline/env.
FROM python:3.12-slim

WORKDIR /app

# rdkit's manylinux wheel dynamically links against these even though
# nothing here ever opens a display. libxrender1/libxext6 cover rdkit.Chem
# itself; utils/drug.py additionally imports rdkit.Chem.Draw (for the drug
# SVG image) which needs libexpat1 too - found the hard way via a 500 on
# /drugs/resolve (ImportError: libexpat.so.1). libsm6/libglib2.0-0 are the
# other two commonly needed alongside it for rdkit's Cairo-based Draw
# backend, added proactively so a second submodule doesn't repeat this.
# libgomp1 (GNU OpenMP runtime) is separate: xgboost/lightgbm's compiled
# cores need it for parallel training - found via scripts/pretrain_models.py
# failing at build time (ImportError: libgomp.so.1).
RUN apt-get update && apt-get install -y --no-install-recommends \
    libxrender1 libxext6 libexpat1 libsm6 libglib2.0-0 libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# backend/requirements.txt is a straight `pip freeze` of the actual working
# dev venv, which was frozen on macOS - it pins pyobjc-* packages that only
# exist for macOS (pynput's Cocoa backend) and would fail to install on
# Linux. pynput itself is also dropped: on Linux it pulls in `evdev`, which
# has no prebuilt wheel and fails to compile without kernel headers we don't
# install here. Neither is needed anyway - cursor.py, the only thing that
# uses pynput, is only wired up on Windows (see main.py).
COPY backend/requirements.txt .
RUN grep -vE '^(pyobjc|pynput)' requirements.txt > requirements.linux.txt \
    && pip install --no-cache-dir -r requirements.linux.txt

COPY frontend.html gesture-config.js ./
COPY backend/ ./backend/

WORKDIR /app/backend

# Bakes LmPTR1's task3 models into the image itself (see
# scripts/pretrain_models.py's docstring for why) so Cloud Run's ephemeral
# filesystem never forces a live, multi-minute retrain on a cold container.
# Needs network access to ChEMBL at build time; if that's ever unreachable
# this only makes the build slower to fail past it, never breaks the image -
# task3 still has its normal live-training fallback for anything not
# cached this way.
RUN python scripts/pretrain_models.py

# Cloud Run sets $PORT and routes traffic there; default it to 8080 so the
# same image also runs fine with a plain `docker run` locally. Shell form
# (no JSON-array CMD) so ${PORT} actually expands; `exec` makes uvicorn PID 1
# so it gets Cloud Run's SIGTERM directly on scale-down/deploy instead of a
# wrapper shell swallowing it.
ENV PORT=8080
EXPOSE 8080
CMD exec uvicorn main:app --host 0.0.0.0 --port ${PORT}
