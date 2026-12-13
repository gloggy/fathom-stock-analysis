"""/api/auth/* -- signup, login, logout, me, change-password, profile, settings.

JWTs are bearer tokens returned in the response body. Logout is client-side
(just discard the token); the server endpoint exists for symmetry so the
frontend can call ``api.logout()`` without a special case.
"""
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, ConfigDict, EmailStr, Field

from .. import models, security
from ..config import settings
from ..deps import CurrentUser, DbSession

router = APIRouter(prefix="/api/auth", tags=["auth"])

# Allowed values, kept server-side as the source of truth for settings validation.
ThemeT = Literal["dark", "light"]
LangT = Literal["en", "he"]
RangeT = Literal["1D", "5D", "1M", "6M", "YTD", "1Y", "3Y", "5Y", "10Y", "Max"]
MarketT = Literal["us", "israel"]
CurrencyT = Literal["USD", "ILS", "EUR"]


# ---------- request/response schemas ----------

class SignupBody(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    name: str | None = Field(default=None, max_length=120)


class LoginBody(BaseModel):
    email: EmailStr
    password: str


class ChangePasswordBody(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class UpdateProfileBody(BaseModel):
    name: str | None = Field(default=None, max_length=120)


class SettingsBody(BaseModel):
    """Partial update; only fields present in the JSON body are touched."""
    theme: ThemeT | None = None
    language: LangT | None = None
    default_range: RangeT | None = None
    default_market: MarketT | None = None
    default_currency: CurrencyT | None = None


class SettingsPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    theme: ThemeT
    language: LangT
    default_range: RangeT
    default_market: MarketT
    default_currency: CurrencyT


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: EmailStr
    name: str | None
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic


# ---------- routes ----------

@router.post("/signup", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def signup(body: SignupBody, db: DbSession) -> TokenResponse:
    email = body.email.lower()
    existing = db.query(models.User).filter(models.User.email == email).first()
    if existing is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists.")
    user = models.User(
        email=email,
        password_hash=security.hash_password(body.password),
        name=(body.name or "").strip() or None,
    )
    # Every user gets a settings row at signup (defaults pre-filled).
    user.settings = models.UserSettings()
    db.add(user)
    db.commit()
    db.refresh(user)
    return TokenResponse(
        access_token=security.create_access_token(user.id),
        user=UserPublic.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse)
def login(body: LoginBody, db: DbSession) -> TokenResponse:
    user = db.query(models.User).filter(models.User.email == body.email.lower()).first()
    if user is None or not security.verify_password(body.password, user.password_hash):
        # Same error for "no such user" and "wrong password" -- doesn't leak emails.
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password.")
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This account is disabled.")
    return TokenResponse(
        access_token=security.create_access_token(user.id),
        user=UserPublic.model_validate(user),
    )


@router.post("/dev-login", response_model=TokenResponse)
def dev_login(db: DbSession) -> TokenResponse:
    """DEV ONLY -- one-click "enter as the main user" with no password.

    Logs in as the first-registered user (your primary account). If the DB is
    empty it seeds a demo user so the button always works. Gated by
    ``settings.dev_login``; returns 404 when disabled so it is invisible in
    production. REMOVE this endpoint (and the frontend button) before shipping;
    set DEV_LOGIN=0 in backend/.env to turn it off immediately.
    """
    if not settings.dev_login:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found.")
    user = db.query(models.User).order_by(models.User.id.asc()).first()
    if user is None:
        user = models.User(
            email="demo@fathom.local",
            password_hash=security.hash_password("demo-password-change-me"),
            name="Demo User",
        )
        user.settings = models.UserSettings()
        db.add(user)
        db.commit()
        db.refresh(user)
    return TokenResponse(
        access_token=security.create_access_token(user.id),
        user=UserPublic.model_validate(user),
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(_: CurrentUser) -> None:
    # Stateless JWT: the client deletes its token. Endpoint exists for symmetry
    # and so the auth header is validated (rejecting calls with bad tokens).
    return None


@router.get("/me", response_model=UserPublic)
def me(user: CurrentUser) -> UserPublic:
    return UserPublic.model_validate(user)


@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(body: ChangePasswordBody, user: CurrentUser, db: DbSession) -> None:
    if not security.verify_password(body.current_password, user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Current password is incorrect.")
    if body.current_password == body.new_password:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "New password must be different.")
    user.password_hash = security.hash_password(body.new_password)
    db.add(user)
    db.commit()


@router.patch("/me", response_model=UserPublic)
def update_profile(body: UpdateProfileBody, user: CurrentUser, db: DbSession) -> UserPublic:
    if body.name is not None:
        user.name = body.name.strip() or None
    db.add(user)
    db.commit()
    db.refresh(user)
    return UserPublic.model_validate(user)


def _ensure_settings(user: models.User, db) -> models.UserSettings:
    if user.settings is None:
        user.settings = models.UserSettings()
        db.add(user)
        db.commit()
        db.refresh(user)
    return user.settings


@router.get("/settings", response_model=SettingsPublic)
def get_settings(user: CurrentUser, db: DbSession) -> SettingsPublic:
    return SettingsPublic.model_validate(_ensure_settings(user, db))


@router.patch("/settings", response_model=SettingsPublic)
def update_settings(body: SettingsBody, user: CurrentUser, db: DbSession) -> SettingsPublic:
    s = _ensure_settings(user, db)
    # exclude_unset: only fields the client actually sent are touched.
    for k, v in body.model_dump(exclude_unset=True).items():
        if v is not None:
            setattr(s, k, v)
    db.add(s)
    db.commit()
    db.refresh(s)
    return SettingsPublic.model_validate(s)
