import hashlib
import os
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Literal

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import CheckConstraint, DateTime, String, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from .db import Base, get_db, new_id

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])
password_hasher = PasswordHasher()
COOKIE = "freetrack_session"


def now():
    return datetime.now(timezone.utc)


def aware(value):
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value


def digest(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


class Owner(Base):
    __tablename__ = "owners"
    __table_args__ = (CheckConstraint("singleton = 1", name="single_owner"),)
    singleton: Mapped[int] = mapped_column(unique=True, default=1)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    workspace_id: Mapped[str] = mapped_column(String(36), unique=True, default=new_id)
    password_hash: Mapped[str] = mapped_column(String(255))
    language: Mapped[str] = mapped_column(String(2), default="ru")
    timezone: Mapped[str] = mapped_column(String(100), default="UTC")
    theme: Mapped[str] = mapped_column(String(36), default="light")


class BrowserSession(Base):
    __tablename__ = "sessions"
    id_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    csrf_token: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class LoginLimit(Base):
    __tablename__ = "login_limit"
    id: Mapped[int] = mapped_column(primary_key=True)
    attempts: Mapped[int]
    window_start: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Token(Base):
    __tablename__ = "access_tokens"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(100))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    scope: Mapped[str] = mapped_column(String(10))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


@dataclass(frozen=True)
class Access:
    actor_id: str
    workspace_id: str
    scope: str
    kind: str


def allowed_origin(request: Request) -> bool:
    origin = request.headers.get("origin")
    permitted = {os.getenv("APP_ORIGIN", "http://localhost:8080"), os.getenv("DEV_ORIGIN", "")}
    return origin in permitted if origin else False


def require_access(request: Request, db: Session = Depends(get_db)) -> Access:
    if request.method not in ("GET", "HEAD", "OPTIONS"):
        db.scalar(select(LoginLimit).where(LoginLimit.id == 1).with_for_update())
    owner = db.scalar(select(Owner))
    if owner is None:
        raise HTTPException(401, "Authentication required")
    authorization = request.headers.get("authorization", "")
    if authorization.startswith("Bearer "):
        secret = authorization[7:]
        token = db.scalar(select(Token).where(Token.token_hash == digest(secret))) if secret else None
        if not token or aware(token.expires_at) <= now():
            raise HTTPException(401, "Authentication required")
        if request.method not in ("GET", "HEAD", "OPTIONS") and token.scope != "write":
            raise HTTPException(403, "Insufficient permissions")
        return Access(owner.id, owner.workspace_id, token.scope, "token")
    secret = request.cookies.get(COOKIE, "")
    session = db.get(BrowserSession, digest(secret)) if secret else None
    if not session or aware(session.expires_at) <= now():
        raise HTTPException(401, "Authentication required")
    if request.method not in ("GET", "HEAD", "OPTIONS"):
        if not allowed_origin(request) or not secrets.compare_digest(request.headers.get("x-csrf-token", ""), session.csrf_token):
            raise HTTPException(403, "Invalid request")
    return Access(owner.id, owner.workspace_id, "write", "session")


def require_owner(access: Access = Depends(require_access)) -> Access:
    if access.kind != "session":
        raise HTTPException(403, "Owner session required")
    return access


class Login(BaseModel):
    password: str = Field(min_length=1, max_length=1024)


@router.post("/login")
def login(body: Login, request: Request, response: Response, db: Session = Depends(get_db)):
    if not allowed_origin(request):
        raise HTTPException(403, "Invalid request")
    limit = db.scalar(select(LoginLimit).where(LoginLimit.id == 1).with_for_update())
    if limit is None:
        raise HTTPException(503, "Login temporarily unavailable")
    if now() - aware(limit.window_start) >= timedelta(minutes=15):
        limit.attempts = 0
        limit.window_start = now()
    if limit.attempts >= 10:
        db.commit()
        raise HTTPException(429, "Too many attempts")
    limit.attempts += 1
    owner = db.scalar(select(Owner))
    valid = False
    if owner:
        try:
            valid = password_hasher.verify(owner.password_hash, body.password)
        except (VerifyMismatchError, InvalidHashError):
            pass
    if not valid:
        db.commit()
        raise HTTPException(401, "Invalid credentials")
    limit.attempts = 0
    session_secret, csrf = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    db.add(BrowserSession(id_hash=digest(session_secret), csrf_token=csrf, expires_at=now() + timedelta(days=7)))
    db.commit()
    response.set_cookie(COOKIE, session_secret, max_age=7*86400, httponly=True, secure=os.getenv("COOKIE_SECURE", "false").lower() == "true", samesite="lax", path="/")
    return {"csrf_token": csrf}


@router.get("/session")
def session(request: Request, access: Access = Depends(require_owner), db: Session = Depends(get_db)):
    current = db.get(BrowserSession, digest(request.cookies[COOKIE]))
    return {"csrf_token": current.csrf_token}


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response, access: Access = Depends(require_owner), db: Session = Depends(get_db)):
    db.delete(db.get(BrowserSession, digest(request.cookies[COOKIE])))
    db.commit()
    response.delete_cookie(COOKIE, path="/")


class TokenCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    scope: Literal["read", "write"]
    expires_at: datetime


@router.get("/tokens")
def list_tokens(access: Access = Depends(require_owner), db: Session = Depends(get_db)):
    return [{"id": t.id, "name": t.name, "scope": t.scope, "expires_at": t.expires_at} for t in db.scalars(select(Token)).all()]


@router.post("/tokens", status_code=201)
def create_token(body: TokenCreate, access: Access = Depends(require_owner), db: Session = Depends(get_db)):
    if body.expires_at.tzinfo is None or body.expires_at <= now():
        raise HTTPException(422, "Expiration must be in the future and include a timezone")
    secret = secrets.token_urlsafe(32)
    token = Token(name=body.name, scope=body.scope, expires_at=body.expires_at, token_hash=digest(secret))
    db.add(token)
    db.commit()
    return {"id": token.id, "name": token.name, "scope": token.scope, "expires_at": token.expires_at, "token": secret}


@router.delete("/tokens/{token_id}", status_code=204)
def delete_token(token_id: str, access: Access = Depends(require_owner), db: Session = Depends(get_db)):
    token = db.get(Token, token_id)
    if token is None:
        raise HTTPException(404, "Not found")
    db.delete(token)
    db.commit()
