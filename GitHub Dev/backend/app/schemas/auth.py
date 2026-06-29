from pydantic import BaseModel, EmailStr

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str | None = None

class Token(BaseModel):
    access_token: str
    token_type: str = 'bearer'

class TokenData(BaseModel):
    user_id: str | None = None

class UserOut(BaseModel):
    id: str
    email: EmailStr
    name: str | None = None
    role: str
