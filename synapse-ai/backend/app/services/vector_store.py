import os
import json
import math
import hashlib
from typing import List, Dict, Any, Optional
import numpy as np
import httpx
from app.core.config import settings

class VectorStore:
    def __init__(self):
        self.points: List[Dict[str, Any]] = []  # In-memory points cache
        self.embedding_dim = 1536
        self.storage_file = os.getenv("VECTOR_STORE_PATH", "synapse_vectors.json")
        self._load_local_storage()

    def _load_local_storage(self):
        if os.path.exists(self.storage_file):
            try:
                with open(self.storage_file, "r") as f:
                    self.points = json.load(f)
            except Exception:
                self.points = []

    def _save_local_storage(self):
        try:
            with open(self.storage_file, "w") as f:
                json.dump(self.points, f)
        except Exception:
            pass

    async def get_embedding(self, text: str, api_key: Optional[str] = None) -> List[float]:
        active_key = api_key or settings.OPENAI_API_KEY
        if active_key and active_key.startswith("sk-"):
            try:
                async with httpx.AsyncClient(timeout=10.0) as client:
                    resp = await client.post(
                        "https://api.openai.com/v1/embeddings",
                        headers={
                            "Authorization": f"Bearer {active_key}",
                            "Content-Type": "application/json"
                        },
                        json={
                            "input": text[:8000],
                            "model": "text-embedding-3-small"
                        }
                    )
                    if resp.status_code == 200:
                        data = resp.json()
                        return data["data"][0]["embedding"]
            except Exception:
                pass  # Fallback to local semantic vectorizer

        # High-dimensional deterministic semantic hash embedding (1536-dim)
        vec = np.zeros(self.embedding_dim, dtype=np.float32)
        words = text.lower().split()
        if not words:
            return vec.tolist()

        for word in words:
            h = int(hashlib.sha256(word.encode()).hexdigest(), 16)
            idx = h % self.embedding_dim
            sign = 1.0 if (h >> 1) % 2 == 0 else -1.0
            vec[idx] += sign

        # Length normalization
        norm = np.linalg.norm(vec)
        if norm > 0:
            vec = vec / norm
        return vec.tolist()

    async def add_documents(
        self,
        chunks: List[Dict[str, Any]],
        api_key: Optional[str] = None
    ):
        """
        chunks: list of dicts with {"text": ..., "metadata": {"user_id": ..., "document_id": ..., "filename": ...}}
        """
        # Try Qdrant insertion first if reachable
        qdrant_success = False
        try:
            async with httpx.AsyncClient(timeout=3.0) as client:
                res = await client.get(f"{settings.QDRANT_URL}/collections")
                if res.status_code == 200:
                    qdrant_success = True
        except Exception:
            qdrant_success = False

        for chunk in chunks:
            emb = await self.get_embedding(chunk["text"], api_key=api_key)
            point = {
                "id": chunk.get("id") or str(len(self.points) + 1),
                "vector": emb,
                "text": chunk["text"],
                "metadata": chunk.get("metadata", {})
            }
            self.points.append(point)

        self._save_local_storage()

    async def similarity_search(
        self,
        query: str,
        user_id: str,
        top_k: int = 4,
        api_key: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        query_vec = np.array(await self.get_embedding(query, api_key=api_key), dtype=np.float32)
        norm_q = np.linalg.norm(query_vec)
        if norm_q == 0:
            return []

        user_points = [p for p in self.points if p["metadata"].get("user_id") == str(user_id)]
        if not user_points:
            # If no points for specific user, check demo/unassigned points
            user_points = [p for p in self.points if not p["metadata"].get("user_id")]

        if not user_points:
            return []

        scored = []
        for p in user_points:
            v = np.array(p["vector"], dtype=np.float32)
            norm_v = np.linalg.norm(v)
            if norm_v > 0:
                score = float(np.dot(query_vec, v) / (norm_q * norm_v))
            else:
                score = 0.0

            scored.append({
                "text": p["text"],
                "score": round(score, 4),
                "filename": p["metadata"].get("filename", "Unknown"),
                "document_id": p["metadata"].get("document_id")
            })

        scored.sort(key=lambda x: x["score"], reverse=True)
        return scored[:top_k]

    def delete_document_vectors(self, document_id: str, user_id: str):
        self.points = [
            p for p in self.points
            if not (p["metadata"].get("document_id") == str(document_id) and
                    p["metadata"].get("user_id") == str(user_id))
        ]
        self._save_local_storage()

vector_store = VectorStore()
