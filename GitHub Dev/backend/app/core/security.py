from datetime import datetime, timedelta
from jose import JWTError, jwt
import os
import hashlib
import binascii
from starlette.config import Config

config = Config('.env')
SECRET_KEY = config('SECRET_KEY', default='change_this_secret')
ALGORITHM = config('ALGORITHM', default='HS256')
ACCESS_TOKEN_EXPIRE_MINUTES = config('ACCESS_TOKEN_EXPIRE_MINUTES', cast=int, default=60)

# Simple PBKDF2-HMAC-SHA256 password hashing for local development.
# Format: pbkdf2_sha256$iterations$salt_hex$hash_hex
PBKDF2_ITERATIONS = 120_000
SALT_SIZE = 16

def _pbkdf2_hash(password: str, salt: bytes | None = None) -> str:
    if salt is None:
        salt = os.urandom(SALT_SIZE)
    dk = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${binascii.hexlify(salt).decode()}${binascii.hexlify(dk).decode()}"

def _pbkdf2_verify(password: str, hashed: str) -> bool:
    try:
        scheme, iter_s, salt_hex, hash_hex = hashed.split('$')
        if scheme != 'pbkdf2_sha256':
            return False
        iterations = int(iter_s)
        salt = binascii.unhexlify(salt_hex)
        dk = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, iterations)
        return binascii.hexlify(dk).decode() == hash_hex
    except Exception:
        return False

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return _pbkdf2_verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return _pbkdf2_hash(password)

def create_access_token(data: dict, expires_delta: timedelta | None = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({'exp': expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def decode_access_token(token: str) -> dict | None:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except JWTError:
        return None
