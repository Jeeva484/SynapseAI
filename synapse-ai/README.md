# SynapseAI

SynapseAI is a document Q&A application with a FastAPI backend and a Next.js
frontend. It supports account registration, document uploads, retrieval, and
streamed chat responses.

## Live app

**Not deployed yet.** The public URL will be added here after deployment.

## Run locally with Docker Compose

1. Review `.env.example` and set the variables in `.env` (do not overwrite an
   existing `.env` without checking its current values). For Compose, set
   `DATABASE_URL` to the PostgreSQL URL shown in `.env.example` and make its
   password match `POSTGRES_PASSWORD`.
2. Set unique values for `POSTGRES_PASSWORD`, `SECRET_KEY`, and
   `NEXTAUTH_SECRET`. Add `OPENAI_API_KEY` if you want to use OpenAI.
   Generate secrets with `openssl rand -hex 32`.
3. Start the services:

   ```sh
   docker compose up --build
   ```

4. Open the Next.js app at <http://localhost:3000>. The FastAPI docs are at
   <http://localhost:8000/api/v1/docs>.

Do not commit `.env`; `.gitignore` excludes it and local database/vector files.
Keep `.env.example` as a template with placeholders only.
Use a new random `SECRET_KEY` for deployment; do not reuse keys from earlier
development configurations.

## Run without Docker

The backend can run with SQLite using the root `.env` configuration:

```sh
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

In another terminal:

```sh
cd frontend
npm ci
npm run dev
```

The Next.js app is at <http://localhost:3000>. For local frontend-to-backend
requests, keep `NEXT_PUBLIC_API_URL` set to
`http://localhost:8000/api/v1`.

## GitHub

Initialize a repository if needed, inspect the files before staging, and push
only after confirming no secrets or private user data are included:

```sh
git init
git add .
git status --short
git commit -m "Prepare SynapseAI for deployment"
git remote add origin <your-github-repository-url>
git push -u origin HEAD
```

## Deployment notes

Choose a host that can run Docker Compose or deploy the frontend and backend as
separate services. Configure the environment variables from `.env.example` in
the host's secret/configuration settings; use the deployed HTTPS origins for
`NEXTAUTH_URL`, `CORS_ORIGINS`, and `NEXT_PUBLIC_API_URL`. The latter is baked
into the frontend bundle at image-build time, so set it before building the
frontend image.

Docker Compose persists the PostgreSQL data and file-backed vector index in
named volumes. If deploying outside Compose, arrange persistent storage for
both. The current vector store is file-backed; the included Qdrant service is
not yet used for indexing or retrieval. Add the final deployed URL to the
**Live app** section above once it has been verified.

Compose binds its published ports to loopback. For public access, configure a
host-level HTTPS reverse proxy for the frontend and API; do not expose the
database or vector-store ports publicly.
