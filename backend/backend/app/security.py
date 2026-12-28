import uuid
from datetime import datetime, timedelta, timezone
import bcrypt, jwt
from fastapi import Cookie, Depends, HTTPException
from sqlalchemy.orm import Session
from .config import settings
from .db import get_db
from .models import User

def hash_password(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()

def verify_password(p: str, h: str) -> bool:
    return bcrypt.checkpw(p.encode(), h.encode())

def make_token(user_id: uuid.UUID) -> str:
    exp = datetime.now(timezone.utc) + timedelta(days=settings.session_days)
    return jwt.encode({"sub": str(user_id), "exp": exp}, settings.secret_key, algorithm="HS256")

def current_user(session: str | None = Cookie(default=None), db: Session = Depends(get_db)) -> User:
    try:
        if not session:
            raise ValueError
        user = db.get(User, uuid.UUID(jwt.decode(session, settings.secret_key, algorithms=["HS256"])["sub"]))
    except (ValueError, jwt.PyJWTError):
        user = None
    if user is None:
        raise HTTPException(401, "Not signed in")
    return user