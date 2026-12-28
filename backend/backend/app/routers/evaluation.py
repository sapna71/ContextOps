import math
import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from ..config import settings
from ..db import get_db
from ..faithfulness import judge_faithfulness
from ..llm import generate
from ..models import Chunk, EvalCase, EvalRun, Source, User
from ..security import current_user
from .search import Cand, Mode, dense, lexical, ranked

router = APIRouter(prefix="/eval", tags=["evaluation"])
MODES: tuple[Mode, ...] = ("bm25", "dense", "hybrid", "rrf", "rerank")

class CaseIn(BaseModel):
    question: str = Field(min_length=3, max_length=500)
    source: str = Field(min_length=1, max_length=255)
    contains: str = Field("", max_length=200)

class CaseOut(CaseIn):
    id: str

class RunIn(BaseModel):
    k: int = Field(5, ge=1, le=20)
    faithfulness: bool = False  # LLM-judged; slower and uses Gemini

class RunOut(BaseModel):
    id: str
    batch: str
    mode: str
    k: int
    cases: int
    recall: float
    mrr: float
    ndcg: float
    faithfulness: float | None = None
    created_at: datetime

def case_out(c: EvalCase) -> CaseOut:
    return CaseOut(id=str(c.id), question=c.question, source=c.source, contains=c.contains)

def run_out(r: EvalRun) -> RunOut:
    return RunOut(id=str(r.id), batch=str(r.batch), mode=r.mode, k=r.k, cases=r.cases,
                  recall=r.recall, mrr=r.mrr, ndcg=r.ndcg, faithfulness=r.faithfulness, created_at=r.created_at)

@router.get("/cases", response_model=list[CaseOut])
def list_cases(user: User = Depends(current_user), db: Session = Depends(get_db)) -> list[CaseOut]:
    return [case_out(c) for c in db.scalars(select(EvalCase).where(EvalCase.owner_id == user.id).order_by(EvalCase.question))]

@router.post("/cases", response_model=CaseOut, status_code=201)
def add_case(body: CaseIn, user: User = Depends(current_user), db: Session = Depends(get_db)) -> CaseOut:
    if not db.scalar(select(Source.id).where(Source.owner_id == user.id, Source.name == body.source)):
        raise HTTPException(400, "Unknown source. Pick one of your connected sources.")
    case = EvalCase(owner_id=user.id, question=body.question, source=body.source, contains=body.contains)
    db.add(case); db.commit()
    return case_out(case)

@router.delete("/cases/{case_id}", status_code=204)
def delete_case(case_id: uuid.UUID, user: User = Depends(current_user), db: Session = Depends(get_db)) -> None:
    case = db.get(EvalCase, case_id)
    if not case or case.owner_id != user.id:
        raise HTTPException(404, "Test question not found")
    db.delete(case); db.commit()

def is_relevant(c: Cand, case: EvalCase) -> bool:
    return c.source == case.source and case.contains.lower() in c.text.lower()

def count_relevant(db: Session, user: User, case: EvalCase) -> int:
    stmt = (select(func.count()).select_from(Chunk).join(Source, Source.id == Chunk.source_id)
            .where(Source.owner_id == user.id, Source.name == case.source))
    if case.contains:
        stmt = stmt.where(Chunk.text.icontains(case.contains, autoescape=True))
    return db.scalar(stmt) or 0

@router.post("/run", response_model=list[RunOut], status_code=201)
def run(body: RunIn, user: User = Depends(current_user), db: Session = Depends(get_db)) -> list[RunOut]:
    """Score every retrieval strategy on every test question. Recall@k is the share of questions with a relevant hit in the top k."""
    cases = list(db.scalars(select(EvalCase).where(EvalCase.owner_id == user.id)))
    if not cases:
        raise HTTPException(400, "Add at least one test question first.")
    if body.faithfulness and not settings.gemini_api_key:
        raise HTTPException(400, "Faithfulness scoring needs GEMINI_API_KEY on the server.")
    faith: list[float] = []
    totals = {m: {"hit": 0.0, "rr": 0.0, "ndcg": 0.0} for m in MODES}
    for case in cases:
        lex, den = lexical(db, user, case.question), dense(db, user, case.question)
        ideal = sum(1 / math.log2(i + 1) for i in range(1, min(count_relevant(db, user, case), body.k) + 1))
        for m in MODES:
            flags = [is_relevant(c, case) for c in ranked(case.question, lex, den, m)[: body.k]]
            first = next((i for i, f in enumerate(flags, 1) if f), None)
            dcg = sum(1 / math.log2(i + 1) for i, f in enumerate(flags, 1) if f)
            totals[m]["hit"] += 1.0 if first else 0.0
            totals[m]["rr"] += 1 / first if first else 0.0
            totals[m]["ndcg"] += dcg / ideal if ideal else 0.0
        if body.faithfulness:  # answer with the reranked pipeline, then check the answer against its sources
            top = ranked(case.question, lex, den, "rerank")[:5]
            passages = [(c.title, c.text) for c in top]
            try:
                score = judge_faithfulness(generate(case.question, passages), passages) if top else None
            except HTTPException:
                score = None
            if score is not None:
                faith.append(score)
    n, batch = len(cases), uuid.uuid4()
    runs = [EvalRun(owner_id=user.id, batch=batch, mode=m, k=body.k, cases=n, recall=t["hit"] / n,
                    mrr=t["rr"] / n, ndcg=t["ndcg"] / n,
                    faithfulness=sum(faith) / len(faith) if faith and m == "rerank" else None) for m, t in totals.items()]
    db.add_all(runs); db.commit()
    return [run_out(r) for r in runs]

@router.get("/runs", response_model=list[RunOut])
def runs(user: User = Depends(current_user), db: Session = Depends(get_db)) -> list[RunOut]:
    rows = db.scalars(select(EvalRun).where(EvalRun.owner_id == user.id).order_by(EvalRun.created_at.desc()).limit(60))
    return [run_out(r) for r in rows]