# SynapseAI

SynapseAI is a local-first document question-answering workspace. Upload PDF,
TXT, Markdown, or DOCX files, retrieve semantically relevant passages, and ask
questions with streamed, source-grounded answers. Ollama is the default AI
provider; OpenAI is optional and is never selected as an automatic fallback.

## Problem and features

People often need answers from a collection of notes and reports without
manually searching each file. SynapseAI indexes uploaded text and shows the
passages used by the answer.

- Ollama chat with `llama3.2` and local `nomic-embed-text` embeddings.
- Optional OpenAI chat, explicitly selected in Settings.
- Streaming chat, stop and regenerate controls, saved conversations for signed-in users.
- Semantic search and clickable source passages in answers.
- PDF, TXT, Markdown, and DOCX parsing; bounded, overlapping text chunks.
- PostgreSQL accounts and conversation history; Qdrant vector storage.
- Browser-isolated guest workspaces and 20 MB upload limit.
- Live API, database, Ollama, and Qdrant status.

## Architecture

```mermaid
flowchart LR
    Browser[Browser / Next.js UI] -->|REST + SSE| API[FastAPI]
    API --> Auth[JWT authentication]
    API --> DB[(PostgreSQL)]
    API --> Qdrant[(Qdrant)]
    API --> Parser[PDF / TXT / MD / DOCX parser]
    Parser --> Chunker[Text chunker]
    Chunker -->|search_document prefix| Embed[Ollama nomic-embed-text]
    Embed --> Qdrant
    API -->|search_query prefix| Embed
    Qdrant -->|ranked passages + metadata| API
    API -->|streamed grounded prompt| LLM[Ollama llama3.2]
    API -. explicitly selected only .-> OpenAI[Optional OpenAI chat API]
    Ollama[Native Ollama on macOS] --- Embed
    Ollama --- LLM
```

### Original and updated design

The repository already had a FastAPI backend, Next.js frontend, PostgreSQL and
Qdrant Compose services, JWT auth, conversation tables, and an RAG-shaped
workflow. In practice, the vector store generated hash vectors (or called
OpenAI) and never inserted points into Qdrant; chat could emit fabricated
responses when no provider was available; uploads were not retained; and the
health endpoint did not actually check its database.

The updated flow uses Ollama for chat and embeddings, a dedicated
model/dimension-specific Qdrant collection, persistent source uploads, and
explicit provider errors. Existing local JSON vectors are retained and lazily
re-embedded; existing Qdrant collections are not overwritten.

## Technology stack

- **Frontend:** Next.js 16, React 19, TypeScript, Tailwind CSS, NextAuth.
- **Backend:** Python 3.11+, FastAPI, Pydantic, SQLAlchemy, HTTPX.
- **AI:** Ollama API (`llama3.2`, `nomic-embed-text`); optional OpenAI chat API.
- **Persistence:** PostgreSQL 16, Qdrant 1.9, persistent Docker volumes.
- **Files:** `pypdf` and `python-docx`; local text extraction (scanned-PDF OCR is not included).

## Repository layout

```text
backend/
  app/
    api/v1/endpoints/     auth, chat, documents, system
    core/                 settings, JWT security, guest-session IDs
    db/                   SQLAlchemy engine and session
    schemas/              request and response validation
    services/             AI provider, parsing, RAG, Qdrant
    static/               legacy backend-served workspace
  tests/                  focused backend unit tests
  Dockerfile
frontend/
  src/app/                Next.js routes and NextAuth handler
  src/components/         chat, layout, and document upload UI
  src/lib/                API client, local preferences, auth
  Dockerfile
docker-compose.yml        PostgreSQL, Qdrant, backend, frontend
.env.example              safe environment template
.github/workflows/ci.yml  frontend and backend CI checks
```

## Prerequisites

- macOS with Docker Desktop and Docker Compose v2, or Python 3.11+ and Node.js 20.9+ for local development.
- Ollama installed and running natively on macOS.
- At least the Llama 3.2 chat model and Nomic embedding model:

  ```sh
  ollama pull llama3.2
  ollama pull nomic-embed-text
  ollama list
  curl http://localhost:11434/api/tags
  ```

Ollama stays on the host. Containers connect to `host.docker.internal:11434`;
no Ollama container or paid API key is needed.

## Configure environment

Create a local environment file and replace the placeholders before starting:

```sh
cp .env.example .env
openssl rand -hex 32
```

Set unique values for `SECRET_KEY`, `NEXTAUTH_SECRET`, and `POSTGRES_PASSWORD`.
Keep `.env` private; it is excluded from Git. For a PostgreSQL URL built by
Compose, use a password that is URL-safe or URL-encode special characters if
you later provide a `DATABASE_URL` yourself.

| Variable | Default / purpose |
| --- | --- |
| `LLM_PROVIDER` | `ollama`; choose `openai` only when intended |
| `OLLAMA_BASE_URL` | Docker: `http://host.docker.internal:11434`; native backend: `http://localhost:11434` |
| `OLLAMA_MODEL` | `llama3.2` |
| `OLLAMA_EMBEDDING_MODEL` | `nomic-embed-text` |
| `OLLAMA_TIMEOUT_SECONDS` | 120 seconds for local model requests |
| `OPENAI_API_KEY` | Optional server key; blank by default |
| `OPENAI_MODEL` | Optional-provider default: `gpt-4o-mini` |
| `QDRANT_URL` | Compose: `http://qdrant:6333`; native backend: `http://localhost:6333` |
| `DATABASE_BACKEND` | Compose: `postgresql`; native quick start: `sqlite` |
| `MAX_UPLOAD_BYTES` | 20 MiB |
| `CHUNK_SIZE`, `CHUNK_OVERLAP` | 700 and 120 characters |
| `RAG_TOP_K`, `RAG_MIN_SIMILARITY` | 4 passages and 0.25 cosine threshold |
| `RAG_MAX_CONTEXT_CHARS` | 10,000 characters |

The browser stores the optional per-user OpenAI key in local storage and sends
it only for requests explicitly using the OpenAI provider. Ollama embeddings
remain local for both chat-provider choices.

## Start with Docker Compose

1. Confirm the two Ollama models are installed and Ollama responds at
   `http://localhost:11434/api/tags`.
2. Configure `.env` as above.
3. Build and start the services:

   ```sh
   docker compose up --build -d
   docker compose ps
   docker compose logs -f backend frontend
   ```

4. Open the frontend at <http://localhost:3002>.

Services are bound to loopback: frontend `3002`, API `8000`, PostgreSQL `5432`,
and Qdrant `6333`/`6334`. Docker persists PostgreSQL, Qdrant, and uploads/vector
metadata in named volumes. `docker compose down` retains volumes; **do not use
`docker compose down -v`** unless you explicitly intend to delete them.

### Verified local deployment

The Docker stack was rebuilt and tested on macOS with Docker Desktop:

- All application containers are running and healthy.
- Ollama is reachable natively at `http://localhost:11434`.
- `llama3.2` and `nomic-embed-text` are installed and available.
- The backend reaches Ollama through `host.docker.internal:11434`.
- PostgreSQL, Qdrant, and the backend health checks pass.
- The frontend is available at `http://localhost:3002` and responds with HTTP 200.
- The backend API is available at `http://localhost:8000`.
- API status reports PostgreSQL, Ollama, and Qdrant as online.
- OpenAI remains optional and unconfigured by default.
- Existing Docker volumes and existing uploaded document vectors were preserved.

Useful live checks:

```sh
docker compose ps
curl http://localhost:8000/api/v1/system/health
curl http://localhost:8000/api/v1/system/status
curl http://localhost:8000/api/v1/system/models
curl http://localhost:3002/
```

## Run locally without Docker

Start PostgreSQL and Qdrant separately, or use SQLite for the database. From
the repository root:

```sh
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export DATABASE_BACKEND=sqlite
export DATABASE_URL=sqlite+aiosqlite:///./synapse.db
export DATA_DIR=./data
export VECTOR_STORE_PATH=./data/synapse_vectors.json
export QDRANT_URL=http://127.0.0.1:6333
export OLLAMA_BASE_URL=http://127.0.0.1:11434
export CORS_ORIGINS=http://localhost:3002
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

In another terminal:

```sh
cd frontend
npm ci
NEXTAUTH_URL=http://localhost:3002 \
NEXTAUTH_SECRET="$(openssl rand -hex 32)" \
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1 \
INTERNAL_API_URL=http://localhost:8000/api/v1 \
npm run dev -- --hostname 127.0.0.1 --port 3002
```

Open <http://localhost:3002>. For local PostgreSQL, set
`DATABASE_BACKEND=postgresql`, `POSTGRES_HOST=localhost`, and the matching
PostgreSQL credentials. Qdrant must also be available locally.

## API endpoints

Interactive OpenAPI docs: <http://localhost:8000/api/v1/docs>

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/system/health` | Backend liveness |
| `GET` | `/api/v1/system/status` | Database, Ollama, and Qdrant status |
| `GET` | `/api/v1/system/models` | Installed Ollama models and provider choices |
| `POST` | `/api/v1/auth/register` | Register an account |
| `POST` | `/api/v1/auth/token` | Sign in and receive a JWT |
| `GET` | `/api/v1/auth/me` | Current authenticated user |
| `POST` | `/api/v1/documents/upload` | Validate, retain, parse, embed, and index a file |
| `GET` | `/api/v1/documents/` | List the current user's documents |
| `POST` | `/api/v1/documents/{id}/reindex` | Re-embed a retained authenticated user's document |
| `DELETE` | `/api/v1/documents/{id}` | Delete an owned document and its active vectors |
| `POST` | `/api/v1/chat/stream` | SSE chat; emits `sources`, `token`, `done`, or `error` events |
| `GET` | `/api/v1/chat/conversations` | List saved conversations |
| `GET` | `/api/v1/chat/conversations/{id}` | Load an owned conversation |
| `DELETE` | `/api/v1/chat/conversations/{id}` | Delete an owned conversation |

Guest clients send a stable UUID in the `X-Guest-Session` header. The web app
generates and stores this browser-local identifier automatically; it is not a
replacement for account authentication.

## Testing and checks

```sh
# Backend unit tests, dependency health, and syntax
cd backend
.venv/bin/python -m unittest discover -s tests -v
.venv/bin/python -m pip check
.venv/bin/python -m compileall -q app tests

# Frontend
cd ../frontend
npm ci
npm run lint
npm run typecheck
npm run build
npm audit
```

Runtime checks with the stack running:

```sh
curl http://localhost:11434/api/tags
curl http://localhost:8000/api/v1/system/status
curl http://localhost:6333/readyz
docker compose ps
```

Upload a small test file in the UI and ask a question that can be answered
directly from it to exercise embeddings, Qdrant retrieval, streamed generation,
and citations. An unrelated question should report that no relevant document
context was found rather than inventing an answer.

## Troubleshooting

- **Ollama is offline in Settings:** confirm native Ollama is running and that
  `OLLAMA_BASE_URL` is correct. Containers on macOS use
  `http://host.docker.internal:11434`.
- **Model not installed:** run `ollama pull llama3.2` and
  `ollama pull nomic-embed-text`; then refresh Settings.
- **Qdrant unavailable:** use `docker compose logs qdrant`; native backend
  processes use `http://localhost:6333`, containers use `http://qdrant:6333`.
- **PostgreSQL connection failure:** check `docker compose ps` and ensure
  `POSTGRES_PASSWORD` is set. Compose creates the database on first startup.
- **Upload rejected:** only PDF, TXT, Markdown, and DOCX up to the configured
  limit are accepted. Scanned PDFs need OCR before upload.
- **Old document cannot be reindexed:** files uploaded before source retention
  was added may have metadata but no stored original. Upload that source again;
  the old index is not automatically deleted.
- **Ports are occupied:** change the host-side port mappings in
  `docker-compose.yml` without exposing database or vector-store ports publicly.

## Security and data handling

- `.env`, databases, vector JSON, uploads, Python virtual environments,
  `node_modules`, and build output are ignored by Git.
- API keys and passwords must never be committed. The default provider is local
  Ollama; the backend does not silently fall back to a paid provider.
- Uploaded originals and application state use persistent local/Docker storage.
- Compose ports bind to `127.0.0.1`; configure TLS and authentication before any
  public deployment.
- Schema creation currently uses SQLAlchemy `create_all`; production schema
  evolution should use versioned migrations.

## CI and future improvements

GitHub Actions runs backend unit/syntax/dependency checks and frontend lint,
type-check, build, and dependency audit. CI does not call Ollama or OpenAI.

Potential follow-up work includes Alembic migrations, OCR for scanned PDFs,
conversation export, richer per-page PDF citations, and load testing with
larger document libraries.

## Git workflow

The repository does not push automatically. To review and publish changes
manually:

```sh
git status
git diff
git add .
git commit -m "Integrate local Ollama RAG"
git push origin main
```
