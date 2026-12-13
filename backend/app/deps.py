"""Shared FastAPI dependencies (DB session, current authenticated user)."""
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError
from sqlalchemy.orm import Session

from . import models, security
from .database import get_db

# tokenUrl is only used by Swagger's "Authorize" dialog; real clients hit /auth/login directly.
_oauth2 = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


def get_current_user(
    token: Annotated[str | None, Depends(_oauth2)],
    db: Annotated[Session, Depends(get_db)],
) -> models.User:
    creds_exc = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if not token:
        raise creds_exc
    try:
        payload = security.decode_token(token)
        sub = payload.get("sub")
        if sub is None:
            raise creds_exc
        user_id = int(sub)
    except (JWTError, ValueError):
        raise creds_exc
    user = db.get(models.User, user_id)
    if user is None or not user.is_active:
        raise creds_exc
    return user


# Type aliases so routes can write `user: CurrentUser, db: DbSession`.
CurrentUser = Annotated[models.User, Depends(get_current_user)]
DbSession = Annotated[Session, Depends(get_db)]
