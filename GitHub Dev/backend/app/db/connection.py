from databases import Database
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from starlette.config import Config

config = Config('.env')
DATABASE_URL = config('DATABASE_URL', default='postgresql+asyncpg://synapse:synapse_password@localhost:5432/synapseai')

database = Database(DATABASE_URL)

sync_url = make_url(DATABASE_URL)
if sync_url.drivername == 'sqlite+aiosqlite':
    sync_url = sync_url.set(drivername='sqlite')
elif sync_url.drivername == 'postgresql+asyncpg':
    sync_url = sync_url.set(drivername='postgresql')

engine = create_engine(sync_url, future=True)
