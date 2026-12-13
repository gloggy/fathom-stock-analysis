"""Password hashing (bcrypt) and JWT issuance/verification.

We use the ``bcrypt`` library directly rather than passlib -- passlib 1.7.4
crashes during init against bcrypt >= 4.1 (a known upstream bug). bcrypt
itself is rock-solid and the API is two functions.

Note: bcrypt has a hard 72-byte input limit. We pre-hash anything longer with
SHA-256 first so very long passwords (or unicode that expands past 72 bytes)
still work and still derive their full entropy from the original secret.
"""
import hashlib
from datetime import datetime, timedelta, timezone

import bcrypt
from jose import jwt

from .config import settings


def _prep(plain: str) -> bytes:
    raw = plain.encode("utf-8")
    if len(raw) > 72:
        # SHA-256 -> 32 bytes hex (64 chars), well under 72.
        raw = hashlib.sha256(raw).hexdigest().encode("utf-8")
    return raw


def hash_password(plain: str) -> str:
    return bcrypt.hashpw(_prep(plain), bcrypt.gensalt(rounds=12)).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(_prep(plain), hashed.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def create_access_token(subject: str | int, expires_minutes: int | None = None) -> str:
    minutes = expires_minutes if expires_minutes is not None else settings.access_token_expire_minutes
    now = datetime.now(timezone.utc)
    payload = {"sub": str(subject), "iat": now, "exp": now + timedelta(minutes=minutes)}
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_token(token: str) -> dict:
    """Returns claims; raises ``jose.JWTError`` on any failure."""
    return jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
