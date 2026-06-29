# SynapseAI

## Intelligent AI Assistant Platform

SynapseAI is a high-performance AI assistant and chatbot platform designed for speed, scalability, and seamless integration. It enables users to interact with multiple AI models through a modern conversational interface, leveraging retrieval-augmented generation (RAG), long-term memory, document intelligence, and real-time streaming responses.

### Key Capabilities

- Multi-model AI support (OpenAI GPT, Anthropic Claude)
- Real-time streaming responses
- Persistent conversation memory
- Document Q&A using RAG
- File upload support: PDF, DOCX, TXT
- Voice-to-text and text-to-speech integration points
- Team workspaces and role-based access controls
- Chat history, search, and analytics
- Customizable AI agents and prompt templates

### Tech Stack

- Frontend: Next.js 15, TypeScript, Tailwind CSS, ShadCN UI, React Query, Zustand
- Backend: FastAPI, Python, SQLAlchemy, PostgreSQL, Redis, JWT Auth
- AI: LangChain, OpenAI API, Anthropic Claude API, Qdrant
- Deployment: Docker, Kubernetes optional, Vercel, Railway

## Workspace Structure

- `frontend/` — Next.js UI and client-side chat experience
- `backend/` — FastAPI REST API, auth, RAG pipeline, agent services
- `docs/` — Database schema and API documentation
- `docker-compose.yml` — Local dev stack orchestration
- `.env.example` — Required environment variables

## Getting Started

### 1. Install dependencies

Frontend:
```bash
git clone <repo>
cd "GitHub Dev"
cd frontend
npm install
```

Backend:
```bash
cd ../backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 2. Configure environment variables

Copy `.env.example` to `.env` in both `frontend` and `backend` as needed.

### 3. Start local services

```bash
docker compose up -d
```

Frontend:
```bash
cd frontend
npm run dev
```

Backend:
```bash
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## Deployment

- Build containers with `docker compose build`
- Push backend and frontend to container registry
- Deploy frontend on Vercel or static host
- Deploy backend on Railway, Fly.io, or Kubernetes
- Use managed PostgreSQL, Redis, and Qdrant for production

## Production Recommendations

- Enable HTTPS and secure cookies
- Use managed PostgreSQL and Redis instances
- Deploy Qdrant as a dedicated vector database service
- Add request throttling and API gateway in front of backend
- Enable observability: logs, tracing, and metrics
- Secure AI API keys with vault or secrets manager
- Add periodic cleanup for old conversations and embeddings
