from pydantic import BaseModel, Field
from typing import Literal, Optional, List, Dict, Any
from datetime import datetime

class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=12000)
    conversation_id: Optional[str] = Field(default=None, max_length=36)
    provider: Optional[Literal["ollama", "openai"]] = None
    model: Optional[str] = Field(default=None, min_length=1, max_length=128)
    temperature: Optional[float] = Field(default=None, ge=0, le=2)
    top_k: Optional[int] = Field(default=None, ge=1, le=10)
    regenerate_message_id: Optional[str] = Field(default=None, max_length=36)
    api_key: Optional[str] = Field(default=None, repr=False, exclude=True)

class MessageResponse(BaseModel):
    id: str
    role: str
    content: str
    sources: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class ConversationResponse(BaseModel):
    id: str
    title: str
    created_at: datetime
    messages: List[MessageResponse] = Field(default_factory=list)

    class Config:
        from_attributes = True

class ConversationListResponse(BaseModel):
    id: str
    title: str
    created_at: datetime

    class Config:
        from_attributes = True
