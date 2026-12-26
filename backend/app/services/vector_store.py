import json
import logging
import asyncio
import uuid
from pathlib import Path
from typing import Any

import httpx

from app.core.config import settings
from app.services.ai_provider import AIProviderError, ollama_embedding

logger = logging.getLogger(__name__)


class VectorStoreError(Exception):
    pass


class VectorStore:
    def __init__(self) -> None:
        self.points: list[dict[str, Any]] = []
        self.storage_file = settings.VECTOR_STORE_PATH
        self.collection_name = settings.ollama_collection_name
        self._legacy_migration_lock = asyncio.Lock()
        self._legacy_migration_done = False
        self._load_local_storage()

    def _load_local_storage(self) -> None:
        if not self.storage_file.exists():
            return
        try:
            loaded = json.loads(self.storage_file.read_text(encoding="utf-8"))
            if not isinstance(loaded, list) or any(not isinstance(point, dict) for point in loaded):
                raise ValueError("Vector index must contain a JSON array of objects.")
            self.points = loaded
        except (OSError, json.JSONDecodeError, ValueError):
            logger.exception("Unable to load the legacy vector index at %s", self.storage_file)
            raise RuntimeError("The existing local vector index could not be loaded; no data was changed.")

    def _save_local_storage(self) -> None:
        self.storage_file.parent.mkdir(parents=True, exist_ok=True)
        temporary_file = self.storage_file.with_suffix(f"{self.storage_file.suffix}.tmp")
        try:
            temporary_file.write_text(json.dumps(self.points), encoding="utf-8")
            temporary_file.replace(self.storage_file)
        except OSError:
            logger.exception("Unable to persist the legacy vector index at %s", self.storage_file)
            raise

    def _headers(self) -> dict[str, str]:
        headers = {"Content-Type": "application/json"}
        if settings.QDRANT_API_KEY:
            headers["api-key"] = settings.QDRANT_API_KEY
        return headers

    async def _request(
        self,
        method: str,
        path: str,
        *,
        json_body: dict[str, Any] | None = None,
        allow_not_found: bool = False,
    ) -> dict[str, Any] | None:
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                response = await client.request(
                    method,
                    f"{settings.QDRANT_URL.rstrip('/')}{path}",
                    headers=self._headers(),
                    json=json_body,
                )
        except httpx.TimeoutException as exc:
            raise VectorStoreError("Qdrant did not respond before the request timed out.") from exc
        except httpx.ConnectError as exc:
            raise VectorStoreError(
                f"Cannot connect to Qdrant at {settings.QDRANT_URL}. Verify the Qdrant service is running."
            ) from exc
        if allow_not_found and response.status_code == 404:
            return None
        if response.is_error:
            raise VectorStoreError(
                f"Qdrant request failed with HTTP {response.status_code}: {response.text[:300]}"
            )
        if not response.content:
            return {}
        try:
            return response.json()
        except json.JSONDecodeError as exc:
            raise VectorStoreError("Qdrant returned an invalid JSON response.") from exc

    async def ensure_collection(self, dimension: int) -> None:
        result = await self._request(
            "GET", f"/collections/{self.collection_name}", allow_not_found=True
        )
        if result is None:
            await self._request(
                "PUT",
                f"/collections/{self.collection_name}",
                json_body={"vectors": {"size": dimension, "distance": "Cosine"}},
            )
            return

        vectors = result.get("result", {}).get("config", {}).get("params", {}).get("vectors", {})
        existing_dimension = vectors.get("size") if isinstance(vectors, dict) else None
        if existing_dimension != dimension:
            raise VectorStoreError(
                f"Qdrant collection '{self.collection_name}' uses {existing_dimension} dimensions, "
                f"but Ollama model '{settings.OLLAMA_EMBEDDING_MODEL}' returned {dimension}. "
                "Existing collections were left untouched."
            )

    def _point_id(self, document_id: str, version: str, chunk_index: int) -> str:
        return str(uuid.uuid5(uuid.NAMESPACE_URL, f"{document_id}:{version}:{chunk_index}"))

    def _document_filter(
        self,
        document_id: str | None = None,
        user_id: str | None = None,
        version: str | None = None,
    ) -> dict[str, Any]:
        must = [{"key": "is_active", "match": {"value": True}}]
        if document_id is not None:
            must.append({"key": "metadata.document_id", "match": {"value": str(document_id)}})
        if user_id is not None:
            must.append({"key": "metadata.user_id", "match": {"value": str(user_id)}})
        if version is not None:
            must.append({"key": "metadata.index_version", "match": {"value": version}})
        return {"must": must}

    async def _activate_version(
        self, document_id: str, user_id: str, version: str
    ) -> None:
        filter_body = {
            "must": [
                {"key": "metadata.document_id", "match": {"value": str(document_id)}},
                {"key": "metadata.user_id", "match": {"value": str(user_id)}},
                {"key": "metadata.index_version", "match": {"value": version}},
            ]
        }
        await self._request(
            "POST",
            f"/collections/{self.collection_name}/points/payload?wait=true",
            json_body={"payload": {"is_active": True}, "filter": filter_body},
        )

    async def _delete_old_versions(
        self, document_id: str, user_id: str, version: str
    ) -> None:
        await self._request(
            "POST",
            f"/collections/{self.collection_name}/points/delete?wait=true",
            json_body={
                "filter": {
                    "must": [
                        {"key": "metadata.document_id", "match": {"value": str(document_id)}},
                        {"key": "metadata.user_id", "match": {"value": str(user_id)}},
                    ],
                    "must_not": [
                        {"key": "metadata.index_version", "match": {"value": version}}
                    ],
                }
            },
        )

    async def _index_records(
        self,
        records: list[dict[str, Any]],
        *,
        activate: bool,
        cleanup_old: bool,
    ) -> None:
        if not records:
            return
        document_ids = {str(record["metadata"]["document_id"]) for record in records}
        user_ids = {str(record["metadata"]["user_id"]) for record in records}
        if len(document_ids) != 1 or len(user_ids) != 1:
            raise ValueError("A single indexing operation must contain one document and one owner.")
        document_id = next(iter(document_ids))
        user_id = next(iter(user_ids))
        version = str(uuid.uuid4())
        dimension: int | None = None
        for start in range(0, len(records), 32):
            batch = records[start : start + 32]
            embeddings = await ollama_embedding(
                [record["text"] for record in batch], purpose="document"
            )
            batch_dimension = len(embeddings[0])
            if dimension is None:
                dimension = batch_dimension
                await self.ensure_collection(dimension)
            elif batch_dimension != dimension:
                raise VectorStoreError("Ollama changed embedding dimensions during indexing.")

            points = []
            for record, embedding in zip(batch, embeddings, strict=True):
                metadata = {
                    **record.get("metadata", {}),
                    "index_version": version,
                    "is_active": False,
                }
                points.append({
                    "id": self._point_id(
                        document_id, version, int(metadata.get("chunk_index", 0))
                    ),
                    "vector": embedding,
                    "payload": {
                        "text": record["text"],
                        "metadata": metadata,
                        "is_active": False,
                    },
                })
            await self._request(
                "PUT",
                f"/collections/{self.collection_name}/points?wait=true",
                json_body={"points": points},
            )
        if activate:
            await self._activate_version(document_id, user_id, version)
            if cleanup_old:
                await self._delete_old_versions(document_id, user_id, version)

    async def add_documents(self, records: list[dict[str, Any]]) -> None:
        await self._index_records(records, activate=True, cleanup_old=True)

    async def migrate_legacy_vectors(self) -> None:
        if self._legacy_migration_done or not self.points:
            return
        async with self._legacy_migration_lock:
            if self._legacy_migration_done:
                return
            groups: dict[tuple[str, str], list[dict[str, Any]]] = {}
            for point in self.points:
                metadata = point.get("metadata", {})
                if metadata.get("ollama_indexed_model") == settings.OLLAMA_EMBEDDING_MODEL:
                    continue
                document_id = str(metadata.get("document_id") or point.get("id", "legacy"))
                user_id = str(metadata.get("user_id", "guest_session_user"))
                groups.setdefault((document_id, user_id), []).append(point)

            for (document_id, user_id), legacy_points in groups.items():
                records = []
                for index, point in enumerate(legacy_points):
                    metadata = dict(point.get("metadata", {}))
                    metadata.setdefault("document_id", document_id)
                    metadata.setdefault("user_id", user_id)
                    metadata.setdefault("chunk_index", index)
                    records.append({
                        "id": str(point.get("id", f"{document_id}_{index}")),
                        "text": point.get("text", ""),
                        "metadata": metadata,
                    })
                await self._index_records(records, activate=True, cleanup_old=False)
                for point in legacy_points:
                    point.setdefault("metadata", {})[
                        "ollama_indexed_model"
                    ] = settings.OLLAMA_EMBEDDING_MODEL
                self._save_local_storage()
            self._legacy_migration_done = True

    async def similarity_search(
        self, query: str, user_id: str, top_k: int = 4
    ) -> list[dict[str, Any]]:
        await self.migrate_legacy_vectors()
        query_vectors = await ollama_embedding([query], purpose="query")
        await self.ensure_collection(len(query_vectors[0]))
        result = await self._request(
            "POST",
            f"/collections/{self.collection_name}/points/search",
            json_body={
                "vector": query_vectors[0],
                "limit": top_k,
                "with_payload": True,
                "filter": self._document_filter(user_id=user_id),
            },
        )
        return [
            {
                "text": point.get("payload", {}).get("text", ""),
                "score": float(point.get("score", 0)),
                "filename": point.get("payload", {}).get("metadata", {}).get("filename", "Unknown"),
                "document_id": point.get("payload", {}).get("metadata", {}).get("document_id"),
            }
            for point in (result or {}).get("result", [])
        ]

    async def delete_document_vectors(self, document_id: str, user_id: str) -> None:
        collection = await self._request(
            "GET", f"/collections/{self.collection_name}", allow_not_found=True
        )
        if collection is not None:
            await self._request(
                "POST",
                f"/collections/{self.collection_name}/points/delete?wait=true",
                json_body={
                    "filter": {
                        "must": [
                            {"key": "metadata.document_id", "match": {"value": str(document_id)}},
                            {"key": "metadata.user_id", "match": {"value": str(user_id)}},
                        ]
                    }
                },
            )
        self.points = [
            point for point in self.points
            if not (
                str(point.get("metadata", {}).get("document_id")) == str(document_id)
                and str(point.get("metadata", {}).get("user_id")) == str(user_id)
            )
        ]
        self._save_local_storage()

    async def document_summaries(self, user_id: str) -> list[dict[str, Any]]:
        result = await self._request(
            "POST",
            f"/collections/{self.collection_name}/points/scroll",
            json_body={
                "limit": 10000,
                "with_payload": True,
                "with_vector": False,
                "filter": self._document_filter(user_id=user_id),
            },
        )
        documents: dict[str, dict[str, Any]] = {}
        for point in (result or {}).get("result", {}).get("points", []):
            metadata = point.get("payload", {}).get("metadata", {})
            doc_id = metadata.get("document_id")
            if not doc_id:
                continue
            summary = documents.setdefault(str(doc_id), {
                "id": str(doc_id),
                "filename": metadata.get("filename", "document"),
                "file_size": metadata.get("file_size", 0),
                "chunk_count": 0,
                "created_at": metadata.get("created_at"),
            })
            summary["chunk_count"] += 1
        return list(documents.values())

    async def health(self) -> dict[str, Any]:
        try:
            result = await self._request(
                "GET", f"/collections/{self.collection_name}", allow_not_found=True
            )
        except VectorStoreError as exc:
            return {"status": "offline", "error": str(exc), "collection": self.collection_name}
        if result is None:
            return {"status": "ready", "collection": self.collection_name, "points": 0}
        details = result.get("result", {})
        return {
            "status": "online",
            "collection": self.collection_name,
            "points": details.get("points_count", 0),
        }


vector_store = VectorStore()
