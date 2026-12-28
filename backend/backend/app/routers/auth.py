import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Response
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from ..config import settings
from ..db import get_db
from ..mailer import send_reset_email
from ..models import PasswordReset, User
from ..security import current_user, hash_password, make_token, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])

class Register(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)

class Login(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: str
    name: str
    email: str

def out(u: User) -> UserOut:
    return UserOut(id=str(u.id), name=u.name, email=u.email)

def start_session(res: Response, u: User) -> None:
    res.set_cookie("session", make_token(u.id), httponly=True, secure=settings.cookie_secure,
                   samesite=settings.cookie_samesite, max_age=settings.session_days * 86400)

@router.post("/register", response_model=UserOut, status_code=201)
def register(body: Register, res: Response, db: Session = Depends(get_db)) -> UserOut:
    email = body.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(409, "An account with this email already exists")
    user = User(email=email, name=body.name, password_hash=hash_password(body.password))
    db.add(user); db.commit()
    start_session(res, user)
    return out(user)

@router.post("/login", response_model=UserOut)
def login(body: Login, res: Response, db: Session = Depends(get_db)) -> UserOut:
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "Incorrect email or password")
    start_session(res, user)
    return out(user)

@router.post("/logout", status_code=204)
def logout(res: Response) -> None:
    res.delete_cookie("session", secure=settings.cookie_secure, samesite=settings.cookie_samesite)

@router.get("/me", response_model=UserOut)
def me(user: User = Depends(current_user)) -> UserOut:
    return out(user)

class Forgot(BaseModel):
    email: EmailStr

class Reset(BaseModel):
    token: str = Field(min_length=20, max_length=200)
    password: str = Field(min_length=8, max_length=72)

def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()

@router.post("/forgot", status_code=202)
def forgot(body: Forgot, tasks: BackgroundTasks, db: Session = Depends(get_db)) -> dict[str, str]:
    """Always answers the same way so the endpoint cannot be used to discover which emails have accounts."""
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    if user:
        token = secrets.token_urlsafe(32)
        db.add(PasswordReset(user_id=user.id, token_hash=digest(token), expires_at=datetime.now(timezone.utc) + timedelta(minutes=30)))
        db.commit()
        tasks.add_task(send_reset_email, user.email, f"{settings.frontend_origin}/reset-password?token={token}")
    return {"detail": "If that email has an account, a reset link has been sent."}

@router.post("/reset")
def reset(body: Reset, db: Session = Depends(get_db)) -> dict[str, str]:
    row = db.scalar(select(PasswordReset).where(PasswordReset.token_hash == digest(body.token),
                                                PasswordReset.used.is_(False), PasswordReset.expires_at > func.now()))
    user = db.get(User, row.user_id) if row else None
    if not row or not user:
        raise HTTPException(400, "This reset link is invalid or has expired.")
    user.password_hash, row.used = hash_password(body.password), True
    db.commit()
    return {"detail": "Password updated. You can sign in now."}