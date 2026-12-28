import uuid
from fastapi.concurrency import run_in_threadpool
from datetime import datetime
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from ..db import get_db
from ..embeddings import embed
from ..ingest import chunk_text, extract_text
from ..models import Chunk, Source, SyncJob, User
from ..security import current_user
from ..sync import run_sync

router = APIRouter(prefix="/sources", tags=["sources"])
MAX_BYTES = 5_000_000

class SourceOut(BaseModel):
    id: str
    name: str
    type: str
    status: str
    count: int

@router.get("", response_model=list[SourceOut])
def list_sources(user: User = Depends(current_user), db: Session = Depends(get_db)) -> list[SourceOut]:
    rows = db.execute(
        select(Source, func.count(Chunk.id)).outerjoin(Chunk).where(Source.owner_id == user.id)
        .group_by(Source.id).order_by(Source.created_at.desc())).all()
    return [SourceOut(id=str(s.id), name=s.name, type=s.type, status=s.status, count=n) for s, n in rows]

@router.post("/upload", response_model=SourceOut, status_code=201)
async def upload(file: UploadFile, user: User = Depends(current_user), db: Session = Depends(get_db)) -> SourceOut:
    name = file.filename or "untitled"
    if not name.lower().endswith((".pdf", ".md", ".txt")):
        raise HTTPException(400, "Upload a PDF, Markdown or text file")
    data = await file.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "File is larger than 5 MB")
    chunks = chunk_text(extract_text(name, data), name)
    if not chunks:
        raise HTTPException(422, "No readable text found in this file")
    source = Source(owner_id=user.id, name=name, type="PDF" if name.lower().endswith(".pdf") else "Markdown")
    vectors = await run_in_threadpool(embed, chunks)
    source.chunks = [Chunk(title=f"{name} · part {i + 1}", text=t, embedding=v) for i, (t, v) in enumerate(zip(chunks, vectors))]
    db.add(source); db.commit()
    return SourceOut(id=str(source.id), name=name, type=source.type, status=source.status, count=len(chunks))

class GithubIn(BaseModel):
    repo: str = Field(pattern=r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")

class JobOut(BaseModel):
    id: str
    source: str
    status: str
    message: str
    files: int
    started_at: datetime
    finished_at: datetime | None

@router.post("/github", response_model=SourceOut, status_code=202)
def connect_github(body: GithubIn, tasks: BackgroundTasks, user: User = Depends(current_user), db: Session = Depends(get_db)) -> SourceOut:
    if db.scalar(select(Source).where(Source.owner_id == user.id, Source.name == body.repo)):
        raise HTTPException(409, "Repository already connected")
    source = Source(owner_id=user.id, name=body.repo, type="GitHub repository", status="Syncing")
    db.add(source); db.flush()
    job = SyncJob(source_id=source.id)
    db.add(job); db.commit()
    tasks.add_task(run_sync, job.id)
    return SourceOut(id=str(source.id), name=source.name, type=source.type, status=source.status, count=0)

@router.post("/{source_id}/sync", response_model=SourceOut, status_code=202)
def resync(source_id: uuid.UUID, tasks: BackgroundTasks, user: User = Depends(current_user), db: Session = Depends(get_db)) -> SourceOut:
    source = db.get(Source, source_id)
    if not source or source.owner_id != user.id:
        raise HTTPException(404, "Source not found")
    if source.type != "GitHub repository":
        raise HTTPException(400, "Only repositories can be synced")
    if db.scalar(select(SyncJob).where(SyncJob.source_id == source.id, SyncJob.status == "Running")):
        raise HTTPException(409, "A sync is already running")
    source.status = "Syncing"
    job = SyncJob(source_id=source.id)
    db.add(job); db.commit()
    tasks.add_task(run_sync, job.id)
    count = db.scalar(select(func.count()).select_from(Chunk).where(Chunk.source_id == source.id)) or 0
    return SourceOut(id=str(source.id), name=source.name, type=source.type, status=source.status, count=count)

@router.get("/jobs", response_model=list[JobOut])
def jobs(user: User = Depends(current_user), db: Session = Depends(get_db)) -> list[JobOut]:
    rows = db.execute(select(SyncJob, Source.name).join(Source, Source.id == SyncJob.source_id)
                      .where(Source.owner_id == user.id).order_by(SyncJob.started_at.desc()).limit(20))
    return [JobOut(id=str(j.id), source=n, status=j.status, message=j.message, files=j.files,
                   started_at=j.started_at, finished_at=j.finished_at) for j, n in rows]

@router.post("/reindex")
def reindex(user: User = Depends(current_user), db: Session = Depends(get_db)) -> dict[str, int]:
    """Embed chunks that have no vector yet (e.g. uploaded before day 3)."""
    rows = list(db.scalars(select(Chunk).join(Source).where(Source.owner_id == user.id, Chunk.embedding.is_(None))))
    for i in range(0, len(rows), 64):
        batch = rows[i:i + 64]
        for chunk, vec in zip(batch, embed([c.text for c in batch])):
            chunk.embedding = vec
    db.commit()
    return {"indexed": len(rows)}

@router.delete("/{source_id}", status_code=204)
def delete_source(source_id: uuid.UUID, user: User = Depends(current_user), db: Session = Depends(get_db)) -> None:
    source = db.get(Source, source_id)
    if not source or source.owner_id != user.id:
        raise HTTPException(404, "Source not found")
    db.delete(source); db.commit()