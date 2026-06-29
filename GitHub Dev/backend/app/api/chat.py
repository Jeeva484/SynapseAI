import uuid

from fastapi import APIRouter, Depends, Header, HTTPException, status
from app.db.connection import database
from app.db.schema import Chat, Message
from app.schemas.chat import ChatCreate, MessageCreate, ChatOut
from app.core.security import decode_access_token

router = APIRouter()

async def get_current_user(authorization: str | None = Header(None)):
    if authorization is None or not authorization.startswith('Bearer '):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail='Missing or invalid authorization header')

    token = authorization.removeprefix('Bearer ').strip()
    payload = decode_access_token(token)
    if not payload or 'sub' not in payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail='Invalid token')
    return payload

@router.post('/chats', response_model=ChatOut)
async def create_chat(payload: ChatCreate, user: dict = Depends(get_current_user)):
    chat_id = str(uuid.uuid4())
    insert_query = Chat.__table__.insert().values(
        id=chat_id,
        workspace_id=payload.workspace_id,
        title=payload.title,
        created_by=user['sub'],
        metadata={},
    )
    await database.execute(insert_query)
    return {
        'id': chat_id,
        'workspace_id': payload.workspace_id,
        'title': payload.title,
        'created_by': user['sub'],
        'metadata': {},
    }

@router.post('/messages')
async def create_message(payload: MessageCreate, user: dict = Depends(get_current_user)):
    insert_query = Message.__table__.insert().values(
        chat_id=payload.chat_id,
        sender=payload.sender,
        content=payload.content,
        role=payload.role,
    )
    await database.execute(insert_query)
    return {'status': 'queued', 'message': 'Message stored for assistant processing'}
