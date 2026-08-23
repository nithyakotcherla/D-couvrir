# NTD Scout — Drug Discovery Platform

Confidence-aware AlphaFold + GNN drug discovery for Neglected Tropical Diseases (Chagas disease, Leishmaniasis, Sleeping Sickness).

This repo has three apps that run independently but share one Firebase project (`drug-discovery-app-be0ca`):

| App | What it is | Tech |
|---|---|---|
| [`drug-discovery-app/`](drug-discovery-app) | Sign-in dashboard — create/manage projects | Vite + React |
| [`pipeline/`](pipeline) | The real 5-model pipeline (AlphaFold → pocket detection → affinity → safety) | Python FastAPI + static HTML/JS |
| [`developer-admin/`](developer-admin) | Internal admin console for app/domain config | Vite + React |

Signing in on **drug-discovery-app** and clicking **New Project** opens **pipeline** in a new tab, pre-filled with your target and scoped to your account — everything you do there is saved back to that same project in Firebase.

## Prerequisites

- Node.js 18+ and npm
- Python 3.11+ and pip

## 1. Start the pipeline (backend + its frontend)

The FastAPI server serves both the API and its own `frontend.html` from one process on **port 8000**.

A virtualenv already exists at `pipeline/env` in this checkout — just activate it. On a fresh clone (no `pipeline/env` yet), create one first with `python -m venv env` from `pipeline/`.

```bash
cd pipeline/backend

../env/Scripts/activate        # Windows (PowerShell: ../env/Scripts/Activate.ps1)
# source ../env/bin/activate   # macOS/Linux
pip install -r ../requirements.txt

uvicorn main:app --reload
```

Open **http://localhost:8000** to use it standalone, or leave it running and launch it from the dashboard instead (see below).

`pipeline/.env` already contains the API keys the backend needs (Gemini, Groq, admin password, Firebase web config) — no changes needed to start it.

## 2. Start the dashboard

```bash
cd drug-discovery-app
npm install
npm run dev
```

Open the printed local URL (typically **http://localhost:5173**), sign in (or use the demo-account button on the login screen), and click **New Project**. That creates a project in Firestore and opens the pipeline (started in step 1) in a new tab with your account and project already linked.

`drug-discovery-app/.env.local` already has the Firebase config plus `VITE_PIPELINE_URL` (defaults to `http://localhost:8000`) — update that one value if you run the pipeline somewhere other than localhost.

## 3. Start the admin console (optional)

Only needed if you're editing disease/target/model configuration, not for the New Project flow above.

```bash
cd developer-admin
npm install
npm run dev
```

## Troubleshooting

- **`npm run build`/`npm run dev`/`npm run lint` fail with "Cannot find native binding"**: the installed `node_modules` is missing the platform-specific optional dependency for Vite's Rust-based bundler (rolldown) or oxlint. Fix by reinstalling in that app's folder:
  ```bash
  rm -rf node_modules package-lock.json
  npm install
  ```
- **Pipeline writes aren't showing up in Firestore**: a brand-new Firebase project denies all reads/writes by default. Open the Firebase console → Firestore/Storage → Rules and allow access (at minimum for the `runs`, `projects`, and `users` collections) — the app fails silently (logs a console warning) rather than breaking the UI when this happens.

## Deploying

`firebase.json` / `.firebaserc` at the repo root already define two Firebase Hosting targets, both on the same project:
- `portal` → `drug-discovery-app/dist`
- `admin` → `developer-admin/dist`

`pipeline/` isn't a static site (it needs a long-lived Python process for SSE streaming), so it deploys separately to **Cloud Run** instead of Firebase Hosting — see below.

### Deploying the pipeline to Cloud Run

`pipeline/Dockerfile` builds the backend + the `frontend.html` it serves itself. One-time setup, then a single command deploys straight from your machine — no GitHub involved.

**One-time setup** (skip anything you've already done):
1. Install the [gcloud CLI](https://cloud.google.com/sdk/docs/install), or just use [Cloud Shell](https://console.cloud.google.com/?cloudshell=true) in the browser (has gcloud preinstalled).
2. Create a GCP project (or reuse one) and enable billing on it — required for Cloud Run even though this app stays within the free tier at low traffic.
3. ```bash
   gcloud auth login
   gcloud config set project YOUR_PROJECT_ID
   gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
   ```

**Deploy:**
```bash
cd pipeline
gcloud run deploy ntd-scout \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --max-instances=1 \
  --timeout=600 \
  --set-env-vars GEMINI_API_KEY="<value from .env>",GROQ_API_KEY="<value from .env>",ADMIN_PASSWORD="<value from .env>"
```
- `--max-instances=1`: the pipeline stores run history in a local SQLite file inside the container. Cloud Run can otherwise spin up multiple concurrent instances, each with its *own* separate file — capping at one instance keeps that data consistent. (That file also resets on every redeploy/cold start after scale-to-zero either way — Firestore already mirrors the important parts, per the sync work in `frontend.html`.)
- `--timeout=600`: safety margin for the SSE progress stream on a target whose ML models weren't pre-baked into the image (see `backend/scripts/pretrain_models.py`) and has to train live on first use — default 300s can be tight for that one-time cost.
- Prints a `*.run.app` URL when done. Set that as `VITE_PIPELINE_URL` in `drug-discovery-app/.env.local` (and redeploy the dashboard) so **New Project** opens the deployed pipeline instead of localhost.
- Re-run the same command any time you want to redeploy after code changes.
