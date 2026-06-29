from fastapi import FastAPI
from app.api import auth, chat
from app.db.connection import database, engine
from app.db.schema import Base

app = FastAPI(title='SynapseAI')

app.include_router(auth.router, prefix='/api/auth', tags=['auth'])
app.include_router(chat.router, prefix='/api/chat', tags=['chat'])

@app.on_event('startup')
async def startup():
    Base.metadata.create_all(engine)
    await database.connect()

@app.on_event('shutdown')
async def shutdown():
    await database.disconnect()
