# SynapseAI

SynapseAI is a document Q&A application with a FastAPI backend and a Next.js
frontend. It supports account registration, document uploads, retrieval, and
streamed chat responses.

## Project layout

- `backend/` — FastAPI API, document ingestion, and file-backed vector search.
- `frontend/` — Next.js user interface.
- `docker-compose.yml` — optional PostgreSQL, Qdrant, backend, and frontend.
- `.env.example` — environment variable template; never put real secrets here.

The current vector search uses a local JSON file. The Qdrant service is included
in Compose but is not yet used by the application.

## Local app status

This is a local development instance, not a public deployment:

- App: <http://localhost:3001>
- API status: <http://localhost:8000/api/v1/system/status>
- API docs: <http://localhost:8000/api/v1/docs>

The default frontend port 3000 was already in use on this machine, so the local
frontend runs on port 3001.

## Run locally (without Docker)

Requirements: Python 3.11+ and Node.js 20+.

1. Make sure a root `.env` exists. If starting from a fresh clone, copy
   `.env.example` to `.env`, then set a random `SECRET_KEY` (at least 32
   characters) and a `NEXTAUTH_SECRET`. Do not overwrite an existing `.env`.
2. For SQLite local development, set `DATABASE_URL` in `.env` to:
   `sqlite+aiosqlite:///./synapse.db`
3. In a terminal, start the backend:

   ```sh
   cd backend
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   CORS_ORIGINS=http://localhost:3001 uvicorn app.main:app --host 127.0.0.1 --port 8000
   ```

4. In a second terminal, start the frontend:

   ```sh
   cd frontend
   npm ci
   NEXTAUTH_URL=http://localhost:3001 NEXTAUTH_SECRET=<your-random-secret> NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1 npm run dev -- --hostname 127.0.0.1 --port 3001
   ```

   Replace `<your-random-secret>` with a locally generated value; do not commit
   it. Generate one with `openssl rand -hex 32`.

## Run with Docker Compose

1. Configure `.env` using `.env.example`. Set unique values for
   `POSTGRES_PASSWORD`, `SECRET_KEY`, and `NEXTAUTH_SECRET`. Make the password
   in `DATABASE_URL` match `POSTGRES_PASSWORD`.
2. Set `CORS_ORIGINS=http://localhost:3001`,
   `NEXTAUTH_URL=http://localhost:3001`, and
   `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1`.
3. Start the stack:

   ```sh
   docker compose up --build
   ```

4. Open <http://localhost:3001>. Compose persists PostgreSQL and vector index
   data in named volumes.

All Compose ports bind to loopback. For public access, use a host with HTTPS
and configure a reverse proxy; do not expose database or vector-store ports.
Configure production secrets, CORS origins, and API URLs in the host settings.
The browser-facing `NEXT_PUBLIC_API_URL` is baked into the frontend at image
build time.

## GitHub

The project is organized in [`synapse-ai/`](https://github.com/Jeeva484/SynapseAI/tree/main/synapse-ai)
in the existing repository. `.gitignore` excludes local `.env` files,
databases, vector indexes, virtual environments, and frontend build output.

## Deployment link

**No public deployment yet.** `localhost` is only reachable on the machine
running the app; add a public HTTPS URL here after deploying to a public host.
