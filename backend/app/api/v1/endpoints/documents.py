import asyncio
import logging
import re
import uuid
from pathlib import Path, PurePath
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Header, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.guest import guest_user_id
from app.core.security import get_current_user_optional
from app.db.session import get_db
from app.models.base import Document, User
from app.schemas.document import DocumentResponse, DocumentUploadResponse
from app.services.ai_provider import AIProviderError
from app.services.document_parser import DocumentParseError, document_parser
from app.services.rag_service import rag_service
from app.services.vector_store import VectorStoreError, vector_store

logger = logging.getLogger(__name__)
router = APIRouter()


def _safe_filename(filename: str | None) -> str:
    normalized = (filename or "").replace("\\", "/").split("/")[-1]
    normalized = re.sub(r"[\x00-\x1f\x7f]", "", normalized).strip()
    return normalized[:255] or "document"


def _stored_file_path(user_id: str, document_id: str, extension: str) -> Path:
    return settings.DATA_DIR / "uploads" / user_id / f"{document_id}{extension}"


def _validated_stored_path(relative_path: str, user_id: str) -> Path:
    data_root = settings.DATA_DIR.resolve()
    stored_path = (data_root / relative_path).resolve()
    if data_root not in stored_path.parents or user_id not in stored_path.parts:
        raise HTTPException(status_code=404, detail="Stored document file not found.")
    return stored_path


async def _read_upload(file: UploadFile) -> bytes:
    content = await file.read(settings.MAX_UPLOAD_BYTES + 1)
    if not content:
        raise HTTPException(status_code=400, detail="Empty file uploaded.")
    if len(content) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds the {settings.MAX_UPLOAD_BYTES // (1024 * 1024)} MB upload limit.",
        )
    return content


@router.post("/upload", response_model=DocumentUploadResponse)
async def upload_document(
    file: UploadFile = File(...),
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
    x_guest_session: Optional[str] = Header(None),
):
    filename = _safe_filename(file.filename)
    extension = PurePath(filename).suffix.lower()
    if extension not in document_parser.supported_extensions:
        raise HTTPException(
            status_code=415,
            detail="Unsupported file type. Upload a PDF, TXT, Markdown, or DOCX file.",
        )
    content = await _read_upload(file)
    try:
        parsed_text = await asyncio.to_thread(document_parser.parse_file, filename, content)
    except DocumentParseError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    user_id = current_user.id if current_user else guest_user_id(x_guest_session)
    document_id = str(uuid.uuid4())
    stored_path = _stored_file_path(user_id, document_id, extension)
    relative_path = str(stored_path.relative_to(settings.DATA_DIR))
    indexed = False
    try:
        await asyncio.to_thread(stored_path.parent.mkdir, parents=True, exist_ok=True)
        await asyncio.to_thread(stored_path.write_bytes, content)
        chunks_count = await rag_service.ingest_file(
            filename=filename,
            content=content,
            user_id=user_id,
            document_id=document_id,
            parsed_text=parsed_text,
        )
        indexed = True
        if current_user:
            db.add(Document(
                id=document_id,
                filename=filename,
                file_path=relative_path,
                file_size=len(content),
                user_id=current_user.id,
                chunk_count=chunks_count,
            ))
            db.commit()
    except (AIProviderError, VectorStoreError) as exc:
        stored_path.unlink(missing_ok=True)
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception:
        db.rollback()
        if indexed:
            try:
                await vector_store.delete_document_vectors(document_id, user_id)
            except VectorStoreError:
                logger.exception("Unable to roll back vectors after an upload failure")
        stored_path.unlink(missing_ok=True)
        logger.exception("Document upload failed during persistence")
        raise HTTPException(status_code=500, detail="Document indexing failed. Check backend logs.")

    return {
        "document_id": document_id,
        "filename": filename,
        "chunks": chunks_count,
        "status": "indexed",
    }


@router.get("/", response_model=List[DocumentResponse])
async def list_documents(
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
    x_guest_session: Optional[str] = Header(None),
):
    if current_user:
        return db.query(Document).filter(
            Document.user_id == current_user.id
        ).order_by(Document.created_at.desc()).all()
    try:
        user_id = guest_user_id(x_guest_session)
        documents = await vector_store.document_summaries(user_id)
    except VectorStoreError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    seen = {document["id"] for document in documents}
    for point in vector_store.points:
        metadata = point.get("metadata", {})
        document_id = metadata.get("document_id")
        if metadata.get("user_id") != user_id or not document_id or document_id in seen:
            continue
        documents.append({
            "id": str(document_id),
            "filename": metadata.get("filename", "document"),
            "file_size": metadata.get("file_size", 0),
            "chunk_count": 1,
            "created_at": metadata.get("created_at"),
        })
        seen.add(document_id)
    return documents


@router.post("/{document_id}/reindex", response_model=DocumentUploadResponse)
async def reindex_document(
    document_id: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    if not current_user:
        raise HTTPException(status_code=401, detail="Sign in to reindex saved documents.")
    document = db.query(Document).filter(
        Document.id == document_id,
        Document.user_id == current_user.id,
    ).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found.")
    stored_path = _validated_stored_path(document.file_path, current_user.id)
    if not stored_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="The original upload is not available for reindexing. Upload the document again.",
        )
    try:
        file_size = await asyncio.to_thread(lambda: stored_path.stat().st_size)
        if file_size > settings.MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail="The stored document exceeds the configured upload limit.",
            )
        content = await asyncio.to_thread(stored_path.read_bytes)
        parsed_text = await asyncio.to_thread(document_parser.parse_file, document.filename, content)
    except DocumentParseError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    try:
        chunks_count = await rag_service.ingest_file(
            filename=document.filename,
            content=content,
            user_id=current_user.id,
            document_id=document.id,
            parsed_text=parsed_text,
        )
    except (AIProviderError, VectorStoreError) as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    document.chunk_count = chunks_count
    db.commit()
    return {
        "document_id": document.id,
        "filename": document.filename,
        "chunks": chunks_count,
        "status": "reindexed",
    }


@router.delete("/{document_id}")
async def delete_document(
    document_id: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
    x_guest_session: Optional[str] = Header(None),
):
    user_id = current_user.id if current_user else guest_user_id(x_guest_session)
    document = None
    if current_user:
        document = db.query(Document).filter(
            Document.id == document_id,
            Document.user_id == current_user.id,
        ).first()
        if not document:
            raise HTTPException(status_code=404, detail="Document not found.")
    else:
        try:
            document_id = str(uuid.UUID(document_id))
        except ValueError as exc:
            raise HTTPException(status_code=404, detail="Document not found.") from exc

    try:
        await vector_store.delete_document_vectors(document_id, user_id)
    except VectorStoreError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    if document:
        stored_path = _validated_stored_path(document.file_path, current_user.id)
        db.delete(document)
        db.commit()
        try:
            stored_path.unlink(missing_ok=True)
        except OSError:
            logger.exception("Unable to remove uploaded document %s", document.id)
            raise HTTPException(
                status_code=500,
                detail="Document was removed from the index but its stored file could not be deleted.",
            )
    else:
        for extension in document_parser.supported_extensions:
            try:
                _stored_file_path(user_id, document_id, extension).unlink(missing_ok=True)
            except OSError as exc:
                logger.exception("Unable to remove guest upload %s", document_id)
                raise HTTPException(
                    status_code=500,
                    detail="Document was removed from the index but its stored file could not be deleted.",
                ) from exc
    return {"status": "deleted", "document_id": document_id}
