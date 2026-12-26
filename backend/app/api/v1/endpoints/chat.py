import json
import logging
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.guest import guest_user_id
from app.core.security import get_current_user_optional
from app.db.session import SessionLocal, get_db
from app.models.base import Conversation, Message, User
from app.schemas.chat import ChatRequest, ConversationListResponse, ConversationResponse
from app.services.ai_provider import AIProviderError, ProviderName
from app.services.rag_service import rag_service
from app.services.vector_store import VectorStoreError

logger = logging.getLogger(__name__)
router = APIRouter()


def _public_stream_error(exc: Exception) -> str:
    if isinstance(exc, (AIProviderError, VectorStoreError)):
        return str(exc)
    logger.exception("Unexpected failure while streaming chat")
    return "An unexpected error occurred while generating the response. Check backend logs."


@router.post("/stream")
async def chat_stream(
    payload: ChatRequest,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
    x_openai_key: Optional[str] = Header(None),
    x_guest_session: Optional[str] = Header(None),
):
    user_id = current_user.id if current_user else guest_user_id(x_guest_session)
    provider: ProviderName = payload.provider or settings.LLM_PROVIDER  # type: ignore[assignment]
    model = payload.model or (
        settings.OLLAMA_MODEL if provider == "ollama" else settings.OPENAI_MODEL
    )
    active_key = payload.api_key or x_openai_key or settings.OPENAI_API_KEY

    conversation = None
    chat_history: list[dict[str, str]] = []
    user_message_id = str(uuid.uuid4())
    regenerate_after_id: str | None = None

    if current_user:
        if payload.conversation_id:
            conversation = db.query(Conversation).filter(
                Conversation.id == payload.conversation_id,
                Conversation.user_id == current_user.id,
            ).first()
            if not conversation:
                raise HTTPException(status_code=404, detail="Conversation not found.")

        if conversation is None:
            title = payload.message[:35] + ("..." if len(payload.message) > 35 else "")
            conversation = Conversation(
                id=str(uuid.uuid4()),
                user_id=current_user.id,
                title=title,
            )
            db.add(conversation)
            db.commit()
            db.refresh(conversation)

        history_records = db.query(Message).filter(
            Message.conversation_id == conversation.id
        ).order_by(Message.created_at.asc(), Message.id.asc()).all()

        if payload.regenerate_message_id:
            target_index = next(
                (
                    index for index, message in enumerate(history_records)
                    if message.id == payload.regenerate_message_id
                    and message.role == "user"
                    and message.content == payload.message
                ),
                None,
            )
            if target_index is None:
                raise HTTPException(status_code=404, detail="Message to regenerate was not found.")
            if any(message.role == "user" for message in history_records[target_index + 1 :]):
                raise HTTPException(
                    status_code=409,
                    detail="Only the latest user message in a conversation can be regenerated.",
                )
            user_message_id = history_records[target_index].id
            chat_history = [
                {"role": message.role, "content": message.content}
                for message in history_records[:target_index]
            ]
            regenerate_after_id = user_message_id
        else:
            chat_history = [
                {"role": message.role, "content": message.content}
                for message in history_records
            ]
            user_message = Message(
                id=user_message_id,
                conversation_id=conversation.id,
                role="user",
                content=payload.message,
            )
            db.add(user_message)
            db.commit()
    elif payload.regenerate_message_id:
        raise HTTPException(status_code=400, detail="Sign in to regenerate saved messages.")

    conversation_id = (
        conversation.id if conversation else (payload.conversation_id or str(uuid.uuid4()))
    )

    async def sse_event_stream():
        full_tokens: list[str] = []
        retrieved_sources: list[dict] = []
        try:
            async for item in rag_service.stream_rag_chat(
                query=payload.message,
                chat_history=chat_history,
                user_id=user_id,
                provider=provider,
                model=model,
                temperature=payload.temperature if payload.temperature is not None else 0.3,
                top_k=payload.top_k,
                openai_api_key=active_key,
            ):
                if item["type"] == "sources":
                    retrieved_sources = item["data"]
                    yield f"event: sources\ndata: {json.dumps(retrieved_sources)}\n\n"
                elif item["type"] == "token":
                    full_tokens.append(item["data"])
                    yield f"event: token\ndata: {json.dumps(item['data'])}\n\n"

            if current_user and conversation:
                with SessionLocal() as background_db:
                    if regenerate_after_id:
                        target = background_db.query(Message).filter(
                            Message.id == regenerate_after_id,
                            Message.conversation_id == conversation.id,
                            Message.role == "user",
                        ).first()
                        if target:
                            later_assistant_messages = background_db.query(Message).filter(
                                Message.conversation_id == conversation.id,
                                Message.role == "assistant",
                                Message.created_at >= target.created_at,
                            ).all()
                            for message in later_assistant_messages:
                                background_db.delete(message)
                    background_db.add(Message(
                        id=str(uuid.uuid4()),
                        conversation_id=conversation.id,
                        role="assistant",
                        content="".join(full_tokens),
                        sources=json.dumps(retrieved_sources) if retrieved_sources else None,
                    ))
                    background_db.commit()

            yield f"event: done\ndata: {json.dumps({'conversation_id': conversation_id})}\n\n"
        except Exception as exc:
            logger.warning("Chat stream failed for provider %s: %s", provider, exc)
            yield f"event: error\ndata: {json.dumps(_public_stream_error(exc))}\n\n"

    return StreamingResponse(
        sse_event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Conversation-Id": conversation_id,
            "X-User-Message-Id": user_message_id,
        },
    )


@router.get("/conversations", response_model=list[ConversationListResponse])
def list_conversations(
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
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
    db: Session = Depends(get_db),
):
    if not current_user:
        raise HTTPException(status_code=404, detail="Not found")

    conversation = db.query(Conversation).filter(
        Conversation.id == conversation_id,
        Conversation.user_id == current_user.id,
    ).first()
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")

    conversation.messages = db.query(Message).filter(
        Message.conversation_id == conversation.id
    ).order_by(Message.created_at.asc(), Message.id.asc()).all()
    return conversation


@router.delete("/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    if not current_user:
        raise HTTPException(status_code=401, detail="Sign in to delete saved conversations.")
    conversation = db.query(Conversation).filter(
        Conversation.id == conversation_id,
        Conversation.user_id == current_user.id,
    ).first()
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    db.delete(conversation)
    db.commit()
    return {"status": "deleted"}
