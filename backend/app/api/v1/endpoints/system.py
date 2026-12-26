import logging

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_db
from app.services.ai_provider import AIProviderError, ollama_model_available, ollama_models
from app.services.vector_store import vector_store

logger = logging.getLogger(__name__)
router = APIRouter()


async def _ollama_status() -> dict:
    try:
        models = await ollama_models()
        return {
            "status": "online",
            "models": models,
            "chat_model": settings.OLLAMA_MODEL,
            "embedding_model": settings.OLLAMA_EMBEDDING_MODEL,
            "chat_model_available": ollama_model_available(settings.OLLAMA_MODEL, models),
            "embedding_model_available": ollama_model_available(
                settings.OLLAMA_EMBEDDING_MODEL, models
            ),
        }
    except AIProviderError as exc:
        return {
            "status": "offline",
            "models": [],
            "chat_model": settings.OLLAMA_MODEL,
            "embedding_model": settings.OLLAMA_EMBEDDING_MODEL,
            "error": str(exc),
        }


@router.get("/health")
def get_health():
    return {"status": "ok", "app_name": settings.PROJECT_NAME}


@router.get("/models")
async def get_models():
    ollama_status = await _ollama_status()
    return {
        "ollama": ollama_status,
        "openai": {
            "models": list(dict.fromkeys([settings.OPENAI_MODEL, "gpt-4o-mini", "gpt-4o"])),
            "server_key_configured": bool(settings.OPENAI_API_KEY),
        },
    }


@router.get("/status")
async def get_system_status(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        database_status = "online"
    except Exception:
        logger.exception("Database health check failed")
        database_status = "offline"

    ollama_status = await _ollama_status()
    qdrant_status = await vector_store.health()
    vector_count = qdrant_status.get("points", 0)
    return {
        "status": "online",
        "app_name": settings.PROJECT_NAME,
        "database": database_status,
        "vector_engine": f"Qdrant ({vector_store.collection_name})",
        "vector_count": vector_count,
        "openai_configured": bool(settings.OPENAI_API_KEY),
        "default_provider": settings.LLM_PROVIDER,
        "default_model": (
            settings.OLLAMA_MODEL if settings.LLM_PROVIDER == "ollama" else settings.OPENAI_MODEL
        ),
        "ollama": ollama_status,
        "qdrant": qdrant_status,
    }
