import uuid
from datetime import datetime
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..db import get_db
from ..llm import generate
from ..models import AskRecord, User, UserSettings
from ..security import current_user
from .search import Mode, dense, lexical, mode_from_label, ranked

router = APIRouter(prefix="/ask", tags=["ask"])
TOP_K = 5

class AskIn(BaseModel):
    question: str = Field(min_length=3, max_length=1000)
    mode: Mode | None = None  # None = the workspace default from Settings

class Citation(BaseModel):
    n: int
    title: str
    source: str
    text: str
    score: float
    bm25_rank: int | None = None
    dense_rank: int | None = None

class AskOut(BaseModel):
    id: str
    question: str
    answer: str
    citations: list[Citation]
    created_at: datetime

def out(r: AskRecord) -> AskOut:
    return AskOut(id=str(r.id), question=r.question, answer=r.answer,
                  citations=[Citation(**c) for c in r.citations], created_at=r.created_at)

@router.post("", response_model=AskOut)
def ask(body: AskIn, user: User = Depends(current_user), db: Session = Depends(get_db)) -> AskOut:
    prefs = db.get(UserSettings, user.id)
    mode = body.mode or mode_from_label(prefs.strategy if prefs else "")
    lex = lexical(db, user, body.question) if mode != "dense" else []
    den = dense(db, user, body.question) if mode != "bm25" else []
    top = ranked(body.question, lex, den, mode)[:TOP_K]
    if top:
        answer = generate(body.question, [(c.title, c.text) for c in top])
    else:
        answer = "I could not find anything relevant to this question in your sources. Try rephrasing, or add the missing documents."
    cites = [Citation(n=i, title=c.title, source=c.source, text=c.text, score=c.score,
                      bm25_rank=c.bm25_rank, dense_rank=c.dense_rank).model_dump() for i, c in enumerate(top, 1)]
    record = AskRecord(owner_id=user.id, question=body.question, answer=answer, citations=cites)
    db.add(record); db.commit()
    return out(record)

@router.get("/history", response_model=list[AskOut])
def history(user: User = Depends(current_user), db: Session = Depends(get_db)) -> list[AskOut]:
    rows = db.scalars(select(AskRecord).where(AskRecord.owner_id == user.id)
                      .order_by(AskRecord.created_at.desc()).limit(50))
    return [out(r) for r in rows]