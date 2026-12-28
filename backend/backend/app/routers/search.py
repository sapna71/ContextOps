import uuid
from dataclasses import dataclass, replace
from typing import Literal
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session
from ..config import settings
from .. import bm25
from ..db import get_db
from ..embeddings import embed_query
from ..rerank import rerank_scores
from ..models import Chunk, Source, User
from ..security import current_user

router = APIRouter(tags=["search"])
Mode = Literal["bm25", "dense", "hybrid", "rrf", "rerank"]
CANDIDATES, RRF_K, RERANK_POOL = 30, 60, 20

class Hit(BaseModel):
    title: str
    source: str
    score: float
    snippet: str
    bm25_rank: int | None = None
    dense_rank: int | None = None

@dataclass
class Cand:
    id: uuid.UUID
    title: str
    source: str
    snippet: str
    score: float
    text: str = ""
    bm25_rank: int | None = None
    dense_rank: int | None = None

def lexical(db: Session, user: User, q: str) -> list[Cand]:
    """BM25 over the user's chunks; falls back to Postgres full-text search for very large corpora."""
    idx = bm25.build(db, user.id)
    if idx is None:
        return lexical_fts(db, user, q)
    terms = bm25.tokens(q)
    return [Cand(idx.ids[i], idx.titles[i], idx.sources[i], bm25.snippet(idx.texts[i], terms), s, idx.texts[i], bm25_rank=n)
            for n, (i, s) in enumerate(bm25.search(idx, q, CANDIDATES), 1)]

def lexical_fts(db: Session, user: User, q: str) -> list[Cand]:
    query = func.websearch_to_tsquery("english", q)
    score = func.ts_rank(Chunk.tsv, query)
    stmt = (select(Chunk.id, Chunk.title, Source.name, func.ts_headline("english", Chunk.text, query), score, Chunk.text)
            .join(Source, Source.id == Chunk.source_id)
            .where(Source.owner_id == user.id, Chunk.tsv.op("@@")(query))
            .order_by(desc(score)).limit(CANDIDATES))
    return [Cand(i, t, s, h, float(sc), x, bm25_rank=n) for n, (i, t, s, h, sc, x) in enumerate(db.execute(stmt), 1)]

def dense(db: Session, user: User, q: str) -> list[Cand]:
    dist = Chunk.embedding.cosine_distance(embed_query(q))
    stmt = (select(Chunk.id, Chunk.title, Source.name, Chunk.text, dist)
            .join(Source, Source.id == Chunk.source_id)
            .where(Source.owner_id == user.id, Chunk.embedding.is_not(None), 1 - dist >= settings.min_dense_score)
            .order_by(dist).limit(CANDIDATES))
    return [Cand(i, t, s, x[:240], 1 - float(d), x, dense_rank=n) for n, (i, t, s, x, d) in enumerate(db.execute(stmt), 1)]

def normalise(cands: list[Cand]) -> dict[uuid.UUID, float]:
    if not cands:
        return {}
    lo, hi = min(c.score for c in cands), max(c.score for c in cands)
    return {c.id: (c.score - lo) / (hi - lo) if hi > lo else 1.0 for c in cands}

def fuse(lex: list[Cand], den: list[Cand], mode: Mode) -> list[Cand]:
    if mode == "bm25":
        return lex
    if mode == "dense":
        return den
    merged: dict[uuid.UUID, Cand] = {}
    for c in lex + den:  # lexical first, so its highlighted snippet wins
        m = merged.setdefault(c.id, replace(c))
        m.bm25_rank, m.dense_rank = m.bm25_rank or c.bm25_rank, m.dense_rank or c.dense_rank
    nl, nd = normalise(lex), normalise(den)
    for m in merged.values():
        if mode == "hybrid":
            m.score = 0.5 * nl.get(m.id, 0.0) + 0.5 * nd.get(m.id, 0.0)
        else:  # reciprocal rank fusion
            m.score = sum(1 / (RRF_K + r) for r in (m.bm25_rank, m.dense_rank) if r)
    return sorted(merged.values(), key=lambda m: m.score, reverse=True)

def mode_from_label(label: str) -> Mode:
    pairs: tuple[tuple[str, Mode], ...] = (("rerank", "rerank"), ("rrf", "rrf"), ("dense", "dense"), ("bm25", "bm25"), ("keyword", "bm25"), ("hybrid", "hybrid"))
    return next((mode for key, mode in pairs if key in label.lower()), "rrf")

def ranked(q: str, lex: list[Cand], den: list[Cand], mode: Mode) -> list[Cand]:
    """Order candidates for any mode; 'rerank' re-scores the RRF top results with a cross-encoder."""
    if mode != "rerank":
        return fuse(lex, den, mode)
    pool = fuse(lex, den, "rrf")[:RERANK_POOL]
    scores = rerank_scores(q, [c.text for c in pool])
    return sorted((replace(c, score=s) for c, s in zip(pool, scores)), key=lambda c: c.score, reverse=True)

def to_hits(cands: list[Cand], limit: int) -> list[Hit]:
    return [Hit(title=c.title, source=c.source, score=c.score, snippet=c.snippet,
                bm25_rank=c.bm25_rank, dense_rank=c.dense_rank) for c in cands[:limit]]

@router.get("/chunks", response_model=list[Hit])
def browse(limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0),
           user: User = Depends(current_user), db: Session = Depends(get_db)) -> list[Hit]:
    """List the user's indexed chunks, newest source first, so the Explorer can show them without a query."""
    stmt = (select(Chunk.title, Source.name, Chunk.text).join(Source, Source.id == Chunk.source_id)
            .where(Source.owner_id == user.id).order_by(Source.created_at.desc(), Chunk.title).limit(limit).offset(offset))
    return [Hit(title=t, source=s, score=0.0, snippet=x[:240]) for t, s, x in db.execute(stmt)]

@router.get("/search", response_model=list[Hit])
def search(q: str = Query(min_length=2, max_length=200), mode: Mode = "rrf", limit: int = Query(10, ge=1, le=50),
           user: User = Depends(current_user), db: Session = Depends(get_db)) -> list[Hit]:
    lex = lexical(db, user, q) if mode != "dense" else []
    den = dense(db, user, q) if mode != "bm25" else []
    return to_hits(ranked(q, lex, den, mode), limit)

@router.get("/search/compare", response_model=dict[Mode, list[Hit]])
def compare(q: str = Query(min_length=2, max_length=200), limit: int = Query(10, ge=1, le=50),
            user: User = Depends(current_user), db: Session = Depends(get_db)) -> dict[Mode, list[Hit]]:
    lex, den = lexical(db, user, q), dense(db, user, q)
    return {m: to_hits(ranked(q, lex, den, m), limit) for m in ("bm25", "dense", "hybrid", "rrf", "rerank")}