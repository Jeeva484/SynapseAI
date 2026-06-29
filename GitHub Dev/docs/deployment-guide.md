# SynapseAI Deployment Guide

## Recommended Production Architecture

- Frontend: Deploy `frontend` to Vercel or another CDN-backed host.
- Backend: Deploy `backend` to Railway, Fly.io, or Kubernetes.
- Database: Managed PostgreSQL.
- Cache: Managed Redis.
- Vector DB: Qdrant hosted or self-managed.
- Secrets: Store API keys in environment variables or secret manager.

## Docker Setup

Build images:
```bash
docker compose build
```

Run locally:
```bash
docker compose up -d
```

## Environment Variables

Required variables:
- DATABASE_URL
- REDIS_URL
- QDRANT_URL
- SECRET_KEY
- ALGORITHM
- ACCESS_TOKEN_EXPIRE_MINUTES
- OPENAI_API_KEY
- ANTHROPIC_API_KEY
- NEXT_PUBLIC_API_BASE_URL

## Production Optimization

- Enable HTTPS and secure cookies.
- Use a production WSGI server or Uvicorn workers.
- Add request throttling or gateway protections.
- Monitor application logs and metrics.
- Use managed database and cache services.
- Back up vector store data regularly.
