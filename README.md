# 🧠 SynapseAI — Autonomous Document Intelligence & RAG Platform

> **Live Server Status**: 🟢 **ONLINE** at **[http://localhost:8000](http://localhost:8000)**  
> **Interactive API Docs**: **[http://localhost:8000/api/v1/docs](http://localhost:8000/api/v1/docs)**

---

## ⚡ What is SynapseAI?

**SynapseAI** is an AI-powered conversational assistant and document intelligence platform. It performs **Retrieval-Augmented Generation (RAG)** over uploaded knowledge documents (PDF, Markdown, TXT, CSV), combining semantic cosine vector retrieval with real-time streaming LLM generation (OpenAI GPT-4o / GPT-4 Turbo / built-in Neural Engine).

---

## 🏗️ Architecture & Technologies

| Layer | Technologies & Specifications |
| :--- | :--- |
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Lucide Icons, NextAuth.js |
| **Backend** | FastAPI, Python 3.11+, Pydantic v2, Starlette, Uvicorn (ASGI) |
| **Vector Engine** | Qdrant Vector DB / High-Performance Cosine Vector Store with Multi-Tenant Filtering |
| **Relational DB** | PostgreSQL 16 (production) with SQLAlchemy 2.0 ORM, SQLite zero-config fallback |
| **RAG Pipeline** | Recursive Character Chunking, Cosine Semantic Retrieval, SSE Token Streaming |
| **Security** | Salted 12-round Bcrypt password hashing, JWT HS256 authentication bearer tokens |
| **DevOps** | Multi-stage Dockerfiles, Docker Compose, Vercel standalone deployment |

---

## 🚀 Quick Start & How to Use the Live Website

The SynapseAI server is already compiled and running on your machine!

### 1. Open the Platform
Open your browser and navigate to:
```
http://localhost:8000
```

### 2. Sign In or Use Instant Demo Mode
- Click **"Sign In"** in the top right.
- You can register an account, or click **"Instant Demo Mode"** to start exploring immediately.
- Default test credentials:
  - **Email**: `lead_architect@synapse.ai`
  - **Password**: `ArchitectSecurePass2026!`

### 3. Upload Knowledge Documents
- Drag and drop any PDF, Markdown, or TXT file into the sidebar or the **Knowledge Base** modal.
- A sample technical document is already created for you at `sample_research_paper.txt`.
- The system immediately chunks, vectorizes, and indexes the text into the vector store.

### 4. Ask Questions with Grounded Citations
- Ask questions like:
  - *"What are the key architectural principles of SynapseAI?"*
  - *"Explain the vector storage and chunking parameters."*
- Watch the response stream in real-time, accompanied by **expandable citation pills** showing the exact document source and similarity score!

### 5. Configure Custom AI Model (Optional)
- Click the **Gear (Settings)** icon in the top right.
- Enter your OpenAI API key (`sk-...`) to stream directly from **GPT-4o** or **GPT-4 Turbo**.
- If no key is entered, SynapseAI automatically uses its built-in analytical synthesis engine.

---

## 📁 Repository Structure

```
synapse-ai/
├── .env                              # Active environment variables
├── .env.example                      # Production environment template
├── docker-compose.yml                # Multi-container orchestration (Postgres, Qdrant, Backend, Frontend)
├── sample_research_paper.txt         # Pre-configured test document for RAG verification
├── backend/
│   ├── Dockerfile                    # Multi-stage production container build
│   ├── requirements.txt              # Production Python dependencies
│   └── app/
│       ├── main.py                   # FastAPI app initialization, CORS, lifespan, static mounting
│       ├── static/index.html         # Rich, reactive single-page frontend application
│       ├── core/
│       │   ├── config.py             # Environment & settings management
│       │   └── security.py           # Bcrypt hashing & JWT verification
│       ├── db/
│       │   └── session.py            # SQLAlchemy engine & session factory
│       ├── models/
│       │   └── base.py               # User, Document, Conversation, Message schema
│       ├── schemas/
│       │   ├── auth.py               # Auth & token schemas
│       │   ├── document.py           # Document metadata schemas
│       │   └── chat.py               # Chat stream & conversation schemas
│       ├── services/
│       │   ├── document_parser.py    # PDF stream & text parser
│       │   ├── vector_store.py       # Qdrant + Cosine similarity vector index
│       │   └── rag_service.py        # Chunking, retrieval, and SSE streaming synthesis
│       └── api/v1/
│           ├── router.py             # Master API router
│           └── endpoints/
│               ├── auth.py           # Register, Login, Me endpoints
│               ├── documents.py      # Upload, List, Delete endpoints
│               ├── chat.py           # SSE Streaming Chat & Conversations CRUD
│               └── system.py         # System health & vector store telemetry
└── frontend/
    ├── Dockerfile                    # Next.js standalone runner
    ├── package.json                  # Next.js 14, React 18, Tailwind, NextAuth
    ├── tsconfig.json                 # Strict TypeScript configuration
    ├── next.config.js                # Standalone output & API rewrites
    ├── tailwind.config.ts            # Design system palette
    └── src/
        ├── types/index.ts            # Core TypeScript interfaces
        ├── lib/auth.ts               # NextAuth credentials provider
        ├── components/
        │   ├── chat/ChatContainer.tsx
        │   └── upload/DocumentDropzone.tsx
        └── app/
            ├── layout.tsx
            ├── page.tsx
            └── (dashboard)/chat/page.tsx
```

---

## 🐳 Running with Docker Compose

When Docker is installed on your deployment host:

```bash
# 1. Start all services (PostgreSQL, Qdrant, FastAPI Backend, Next.js Frontend)
docker compose up -d --build

# 2. View running containers
docker compose ps
```
