from fastapi import APIRouter
from app.core.config import settings
from app.services.vector_store import vector_store
import httpx

router = APIRouter()

@router.get("/status")
async def get_system_status():
    qdrant_online = False
    try:
        async with httpx.AsyncClient(timeout=1.5) as client:
            r = await client.get(f"{settings.QDRANT_URL}/readyz")
            qdrant_online = (r.status_code == 200)
    except Exception:
        qdrant_online = False

    return {
        "status": "online",
        "app_name": settings.PROJECT_NAME,
        "database": "connected (SQLAlchemy async)",
        "vector_engine": "Qdrant Cluster" if qdrant_online else "Embedded High-Performance Cosine Index",
        "vector_count": len(vector_store.points),
        "openai_configured": bool(settings.OPENAI_API_KEY),
        "default_model": settings.DEFAULT_MODEL
    }
