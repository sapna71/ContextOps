import uuid
from datetime import datetime, timedelta, timezone
from typing import Literal
import numpy as np
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from ..config import settings
from ..db import get_db
from ..models import AskRecord, Chunk, EvalRun, Source, User, UserSettings
from ..security import current_user

router = APIRouter(tags=["workspace"])
MAX_CHUNKS, MAX_DOCS, NEIGHBOURS = 5000, 60, 3

class DayCount(BaseModel):
    date: str
    queries: int

class RecentQuery(BaseModel):
    question: str
    created_at: datetime

class OverviewOut(BaseModel):
    sources: int
    healthy: int
    syncing: int
    attention: int
    chunks: int
    queries: int
    best_mrr: float | None
    activity: list[DayCount]
    recent_queries: list[RecentQuery]

@router.get("/overview", response_model=OverviewOut)
def overview(days: int = Query(30, ge=7, le=90), user: User = Depends(current_user), db: Session = Depends(get_db)) -> OverviewOut:
    statuses = list(db.scalars(select(Source.status).where(Source.owner_id == user.id)))
    chunks = db.scalar(select(func.count()).select_from(Chunk).join(Source, Source.id == Chunk.source_id)
                       .where(Source.owner_id == user.id)) or 0
    start = datetime.now(timezone.utc).date() - timedelta(days=days - 1)
    day = func.date(AskRecord.created_at)
    counts = {d: n for d, n in db.execute(select(day, func.count()).where(AskRecord.owner_id == user.id, day >= start).group_by(day))}
    best = db.scalar(select(EvalRun.mrr).where(EvalRun.owner_id == user.id, EvalRun.mode == "rerank")
                     .order_by(EvalRun.created_at.desc()).limit(1))
    recent = db.scalars(select(AskRecord).where(AskRecord.owner_id == user.id).order_by(AskRecord.created_at.desc()).limit(4))
    return OverviewOut(
        sources=len(statuses), healthy=statuses.count("Healthy"), syncing=statuses.count("Syncing"),
        attention=len(statuses) - statuses.count("Healthy") - statuses.count("Syncing"),
        chunks=chunks, queries=sum(counts.values()), best_mrr=best,
        activity=[DayCount(date=(start + timedelta(days=i)).isoformat(), queries=counts.get(start + timedelta(days=i), 0)) for i in range(days)],
        recent_queries=[RecentQuery(question=r.question, created_at=r.created_at) for r in recent])

class GNode(BaseModel):
    id: str
    label: str
    kind: Literal["source", "document"]
    source: str
    chunks: int

class GEdge(BaseModel):
    id: str
    source: str
    target: str
    kind: Literal["contains", "similar"]
    weight: float

class GraphOut(BaseModel):
    nodes: list[GNode]
    edges: list[GEdge]

@router.get("/graph", response_model=GraphOut)
def graph(user: User = Depends(current_user), db: Session = Depends(get_db)) -> GraphOut:
    """Sources contain documents; documents are linked when their average embeddings are similar."""
    rows = db.execute(select(Source.id, Source.name, Chunk.title, Chunk.embedding)
                      .join(Source, Source.id == Chunk.source_id)
                      .where(Source.owner_id == user.id, Chunk.embedding.is_not(None)).limit(MAX_CHUNKS)).all()
    docs: dict[tuple[uuid.UUID, str], list[np.ndarray]] = {}
    names: dict[uuid.UUID, str] = {}
    for sid, sname, title, emb in rows:
        names[sid] = sname
        docs.setdefault((sid, title.split(" · part ")[0]), []).append(np.asarray(emb, dtype=float))
    keys = sorted(docs, key=lambda k: len(docs[k]), reverse=True)[:MAX_DOCS]
    nodes = [GNode(id=f"s:{sid}", label=names[sid], kind="source", source=names[sid],
                   chunks=sum(len(docs[k]) for k in keys if k[0] == sid))
             for sid in sorted({k[0] for k in keys}, key=lambda s: names[s])]
    edges: list[GEdge] = []
    vectors: list[np.ndarray] = []
    for sid, doc in keys:
        nid = f"d:{sid}:{doc}"
        nodes.append(GNode(id=nid, label=doc, kind="document", source=names[sid], chunks=len(docs[(sid, doc)])))
        edges.append(GEdge(id=f"c:{nid}", source=f"s:{sid}", target=nid, kind="contains", weight=1.0))
        mean = np.mean(docs[(sid, doc)], axis=0)
        vectors.append(mean / (np.linalg.norm(mean) or 1.0))
    if len(vectors) > 1:
        sims = np.array(vectors) @ np.array(vectors).T
        seen: set[tuple[int, int]] = set()
        for i in range(len(keys)):
            for j in [int(x) for x in np.argsort(-sims[i]) if int(x) != i][:NEIGHBOURS]:
                pair = (min(i, j), max(i, j))
                if sims[i, j] >= settings.graph_min_similarity and pair not in seen:
                    seen.add(pair)
                    edges.append(GEdge(id=f"e:{i}:{j}", source=f"d:{keys[i][0]}:{keys[i][1]}", target=f"d:{keys[j][0]}:{keys[j][1]}",
                                       kind="similar", weight=round(float(sims[i, j]), 3)))
    return GraphOut(nodes=nodes, edges=edges)

class SettingsIn(BaseModel):
    workspace_name: str = Field(min_length=1, max_length=120)
    strategy: str = Field(min_length=1, max_length=60)

class SettingsOut(SettingsIn):
    answer_model: str

def settings_out(row: UserSettings | None) -> SettingsOut:
    return SettingsOut(workspace_name=row.workspace_name if row else "My Workspace",
                       strategy=row.strategy if row else "Hybrid + reranking", answer_model=settings.gemini_model)

@router.get("/settings", response_model=SettingsOut)
def get_settings(user: User = Depends(current_user), db: Session = Depends(get_db)) -> SettingsOut:
    return settings_out(db.get(UserSettings, user.id))

@router.put("/settings", response_model=SettingsOut)
def put_settings(body: SettingsIn, user: User = Depends(current_user), db: Session = Depends(get_db)) -> SettingsOut:
    row = db.get(UserSettings, user.id) or UserSettings(user_id=user.id)
    row.workspace_name, row.strategy = body.workspace_name, body.strategy
    db.add(row); db.commit()
    return settings_out(row)