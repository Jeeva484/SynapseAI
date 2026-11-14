import json
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Header
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from app.db.session import get_db, SessionLocal
from app.models.base import User, Conversation, Message
from app.schemas.chat import ChatRequest, ConversationResponse, ConversationListResponse
from app.core.security import get_current_user_optional
from app.services.rag_service import rag_service

router = APIRouter()

@router.post("/stream")
async def chat_stream(
    payload: ChatRequest,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
    x_openai_key: Optional[str] = Header(None)
):
    user_id = current_user.id if current_user else "guest_session_user"
    active_key = payload.api_key or x_openai_key

    conversation = None
    chat_history = []
    if current_user:
        if payload.conversation_id:
            conversation = db.query(Conversation).filter(
                Conversation.id == payload.conversation_id,
                Conversation.user_id == current_user.id
            ).first()

        if not conversation:
            title = payload.message[:35] + ("..." if len(payload.message) > 35 else "")
            conversation = Conversation(
                id=str(uuid.uuid4()),
                user_id=current_user.id,
                title=title
            )
            db.add(conversation)
            db.commit()
            db.refresh(conversation)

        history_records = db.query(Message).filter(
            Message.conversation_id == conversation.id
        ).order_by(Message.created_at.asc()).all()

        for m in history_records:
            chat_history.append({"role": m.role, "content": m.content})

        user_msg = Message(
            id=str(uuid.uuid4()),
            conversation_id=conversation.id,
            role="user",
            content=payload.message
        )
        db.add(user_msg)
        db.commit()

    conversation_id = conversation.id if conversation else (payload.conversation_id or str(uuid.uuid4()))

    async def sse_event_stream():
        full_tokens = []
        retrieved_sources = []
        try:
            async for item in rag_service.stream_rag_chat(
                query=payload.message,
                chat_history=chat_history,
                user_id=user_id,
                model=payload.model or "gpt-4o",
                temperature=payload.temperature or 0.3,
                top_k=payload.top_k or 4,
                api_key=active_key
            ):
                if item["type"] == "sources":
                    retrieved_sources = item["data"]
                    yield f"event: sources\ndata: {json.dumps(retrieved_sources)}\n\n"
                elif item["type"] == "token":
                    full_tokens.append(item["data"])
                    yield f"event: token\ndata: {json.dumps(item['data'])}\n\n"

            ai_text = "".join(full_tokens)
            if current_user and conversation:
                with SessionLocal() as background_db:
                    sources_str = json.dumps(retrieved_sources) if retrieved_sources else None
                    assistant_msg = Message(
                        id=str(uuid.uuid4()),
                        conversation_id=conversation.id,
                        role="assistant",
                        content=ai_text,
                        sources=sources_str
                    )
                    background_db.add(assistant_msg)
                    background_db.commit()

            yield f"event: done\ndata: {json.dumps({'conversation_id': conversation_id})}\n\n"
        except Exception as e:
            yield f"event: error\ndata: {json.dumps(str(e))}\n\n"

    return StreamingResponse(
        sse_event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Conversation-Id": conversation_id
        }
    )

@router.get("/conversations", response_model=List[ConversationListResponse])
def list_conversations(
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    if not current_user:
        return []
    return db.query(Conversation).filter(
        Conversation.user_id == current_user.id
    ).order_by(Conversation.created_at.desc()).all()

@router.get("/conversations/{conversation_id}", response_model=ConversationResponse)
def get_conversation(
    conversation_id: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    if not current_user:
        raise HTTPException(status_code=404, detail="Not found")

    conv = db.query(Conversation).filter(
        Conversation.id == conversation_id,
        Conversation.user_id == current_user.id
    ).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")

    conv.messages = db.query(Message).filter(
        Message.conversation_id == conv.id
    ).order_by(Message.created_at.asc()).all()
    return conv

@router.delete("/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    if not current_user:
        return {"status": "ok"}
    conv = db.query(Conversation).filter(
        Conversation.id == conversation_id,
        Conversation.user_id == current_user.id
    ).first()
    if conv:
        db.delete(conv)
        db.commit()
    return {"status": "deleted"}
