import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, Header
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.models.base import User, Document
from app.schemas.document import DocumentResponse, DocumentUploadResponse
from app.core.security import get_current_user_optional
from app.services.rag_service import rag_service
from app.services.vector_store import vector_store

router = APIRouter()

@router.post("/upload", response_model=DocumentUploadResponse)
async def upload_document(
    file: UploadFile = File(...),
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
    x_openai_key: Optional[str] = Header(None)
):
    user_id = current_user.id if current_user else "guest_session_user"
    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Empty file uploaded.")

    doc_id = str(uuid.uuid4())
    chunks_count = await rag_service.ingest_file(
        filename=file.filename,
        content=content,
        user_id=user_id,
        document_id=doc_id,
        api_key=x_openai_key
    )

    if current_user:
        doc_record = Document(
            id=doc_id,
            filename=file.filename,
            file_path=f"storage/{user_id}/{doc_id}",
            file_size=len(content),
            user_id=current_user.id,
            chunk_count=chunks_count
        )
        db.add(doc_record)
        db.commit()

    return {
        "document_id": doc_id,
        "filename": file.filename,
        "chunks": chunks_count,
        "status": "indexed"
    }

@router.get("/", response_model=List[DocumentResponse])
def list_documents(
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    if not current_user:
        seen_docs = {}
        for p in vector_store.points:
            meta = p.get("metadata", {})
            if meta.get("user_id") == "guest_session_user":
                d_id = meta.get("document_id")
                if d_id and d_id not in seen_docs:
                    seen_docs[d_id] = {
                        "id": d_id,
                        "filename": meta.get("filename", "guest_doc"),
                        "file_size": 1024,
                        "chunk_count": 1,
                        "created_at": "2026-11-10T00:00:00"
                    }
                elif d_id:
                    seen_docs[d_id]["chunk_count"] += 1
        return list(seen_docs.values())

    return db.query(Document).filter(Document.user_id == current_user.id).order_by(Document.created_at.desc()).all()

@router.delete("/{document_id}")
def delete_document(
    document_id: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    user_id = current_user.id if current_user else "guest_session_user"
    vector_store.delete_document_vectors(document_id, user_id)

    if current_user:
        doc = db.query(Document).filter(
            Document.id == document_id,
            Document.user_id == current_user.id
        ).first()
        if doc:
            db.delete(doc)
            db.commit()

    return {"status": "deleted", "document_id": document_id}
