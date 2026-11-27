# SynapseAI

SynapseAI is a document Q&A application with a FastAPI backend and a Next.js
frontend. It supports account registration, document uploads, retrieval, and
streamed chat responses.

## Quick start

The fastest supported setup uses Docker Compose:

```sh
cp .env.example .env
# Edit .env before starting: replace placeholder passwords and secrets.
docker compose up --build
```

Then open:

- **Application:** <http://localhost:3002>
- **Knowledge workspace:** <http://localhost:3002/chat>
- **API status:** <http://localhost:8000/api/v1/system/status>
- **Interactive API docs:** <http://localhost:8000/api/v1/docs>

Stop the stack with `docker compose down`.

## Using the application

1. Open <http://localhost:3002> (or **Dashboard** at <http://localhost:3002/dashboard>).
2. Optionally create an account at `/register` or sign in at `/login` to save your documents and conversation history across sessions (guest mode also works immediately).
3. Go to **Documents** (<http://localhost:3002/documents>) or use the **Docs** panel in **AI Assistant** (<http://localhost:3002/chat>) to upload a PDF, TXT, or Markdown file (up to 20 MB).
4. Wait for the status to show that the sections have been indexed.
5. Ask a question in **AI Assistant** (<http://localhost:3002/chat>):
   - Press **Enter** to send; use **Shift+Enter** for a new line.
   - Click **Stop** to cancel generation mid-stream, **Copy** to copy an answer, or **New chat** to start fresh.
   - Click any **Source** chip below an AI response to inspect the retrieved passage and similarity score.
6. Manage your account, optional OpenAI API key, model, temperature, Top-K retrieval count, and live backend health in **Settings** (<http://localhost:3002/settings>).

## Troubleshooting

- **The page does not open:** verify with `docker compose ps`, then inspect
  `docker compose logs --tail=100 frontend`.
- **The upload or chat request fails:** verify the API at
  <http://localhost:8000/api/v1/system/status>. For browser requests, ensure
  `CORS_ORIGINS` includes the exact frontend origin (for example,
  `http://localhost:3002`).
- **Port 3002 is occupied:** stop the process using that port or change the
  frontend mapping in `docker-compose.yml`.
- **Database or secrets fail validation:** ensure `.env` contains unique values
  and that `DATABASE_URL` matches `POSTGRES_PASSWORD`.

## Project layout

- `backend/` — FastAPI API, document ingestion, and file-backed vector search.
- `frontend/` — Next.js user interface.
- `docker-compose.yml` — optional PostgreSQL, Qdrant, backend, and frontend.
- `.env.example` — environment variable template; never put real secrets here.

The current vector search uses a local JSON file. The Qdrant service is included
in Compose but is not yet used by the application.

## Local app status

This is a local development instance, not a public deployment:

- App: <http://localhost:3002>
- API status: <http://localhost:8000/api/v1/system/status>
- API docs: <http://localhost:8000/api/v1/docs>

The default frontend port 3000 and port 3001 are already in use on this machine,
so the local frontend runs on port 3002.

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
   CORS_ORIGINS=http://localhost:3002 uvicorn app.main:app --host 127.0.0.1 --port 8000
   ```

4. In a second terminal, start the frontend:

   ```sh
   cd frontend
   npm ci
   NEXTAUTH_URL=http://localhost:3002 NEXTAUTH_SECRET=<your-random-secret> NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1 npm run dev -- --hostname 127.0.0.1 --port 3002
   ```

   Replace `<your-random-secret>` with a locally generated value; do not commit
   it. Generate one with `openssl rand -hex 32`.

## Run with Docker Compose

1. Configure `.env` using `.env.example`. Set unique values for
   `POSTGRES_PASSWORD`, `SECRET_KEY`, and `NEXTAUTH_SECRET`. Make the password
   in `DATABASE_URL` match `POSTGRES_PASSWORD`.
2. Set `CORS_ORIGINS=http://localhost:3002`,
   `NEXTAUTH_URL=http://localhost:3002`, and
   `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1`.
3. Start the stack:

   ```sh
   docker compose up --build
   ```

4. Open <http://localhost:3002>. Compose persists PostgreSQL and vector index
   data in named volumes.

All Compose ports bind to loopback. For public access, use a host with HTTPS
and configure a reverse proxy; do not expose database or vector-store ports.
Configure production secrets, CORS origins, and API URLs in the host settings.
The browser-facing `NEXT_PUBLIC_API_URL` is baked into the frontend at image
build time.

## GitHub

The application source is organized in the repository root, with the backend
and frontend in separate folders. `.gitignore` excludes local `.env` files,
databases, vector indexes, virtual environments, and frontend build output.

## Deployment link

**No public deployment yet.** `localhost` is only reachable on the machine
running the app.

### Deploy a free live demo on Render

1. Click **[Deploy this repository to Render](https://render.com/deploy?repo=https://github.com/Jeeva484/SynapseAI)** using the Blueprint in `render.yaml`.
2. Render creates three resources automatically:
   - `synapseai-demo-api` (FastAPI Python web service)
   - `synapseai-demo-web` (Next.js Node web service)
   - `synapseai-demo-db` (PostgreSQL 16 database)
3. Once deployed, verify that the URLs match across environment variables:
   - On `synapseai-demo-api`: set `CORS_ORIGINS` to your live `synapseai-demo-web` URL (for example `https://synapseai-demo-web.onrender.com`).
   - On `synapseai-demo-web`: set `NEXT_PUBLIC_API_URL` and `INTERNAL_API_URL` to your live `synapseai-demo-api` URL + `/api/v1`, and `NEXTAUTH_URL` to your live `synapseai-demo-web` URL.
4. To enable OpenAI-powered chat on the server, add `OPENAI_API_KEY` to `synapseai-demo-api` in Render (or users can enter their own key in **Settings**). Never commit API keys to GitHub.

This free configuration is for demo use: services can sleep when idle, the free database expires after 30 days, and the local vector index file is stored on ephemeral disk. Do not store important or production data in this deployment.
