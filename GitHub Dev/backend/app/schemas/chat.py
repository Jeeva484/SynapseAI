from pydantic import BaseModel

class ChatCreate(BaseModel):
    workspace_id: str
    title: str

class MessageCreate(BaseModel):
    chat_id: str
    sender: str
    content: str
    role: str

class ChatOut(BaseModel):
    id: str
    workspace_id: str
    title: str
    created_by: str
    metadata: dict | None = None
