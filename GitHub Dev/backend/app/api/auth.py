import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from app.db.connection import database
from app.db.schema import User, UserRole
from app.schemas.auth import UserCreate, Token, UserOut
from app.core.security import get_password_hash, verify_password, create_access_token
from sqlalchemy import select

router = APIRouter()

@router.post('/register', response_model=UserOut)
async def register_user(payload: UserCreate):
    query = select(User).where(User.email == payload.email)
    existing = await database.fetch_one(query)
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail='Email already registered')

    hashed_password = get_password_hash(payload.password)
    user_id = str(uuid.uuid4())
    insert_query = User.__table__.insert().values(
        id=user_id,
        email=payload.email,
        name=payload.name,
        hashed_password=hashed_password,
        role=UserRole.user,
    )
    await database.execute(insert_query)
    return {
        'id': user_id,
        'email': payload.email,
        'name': payload.name,
        'role': UserRole.user.value,
    }

@router.post('/login', response_model=Token)
async def login_user(payload: UserCreate):
    query = select(User).where(User.email == payload.email)
    user = await database.fetch_one(query)
    if not user or not verify_password(payload.password, user['hashed_password']):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail='Invalid credentials')

    token = create_access_token({'sub': str(user['id']), 'role': user['role']})
    return {'access_token': token, 'token_type': 'bearer'}
