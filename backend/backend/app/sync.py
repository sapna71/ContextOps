import logging
import uuid
from sqlalchemy import delete
from .db import SessionLocal
from .embeddings import embed
from .github import GitHubError, fetch_repo
from .ingest import chunk_text
from .models import Chunk, Source, SyncJob, now

log = logging.getLogger(__name__)
BATCH, MAX_CHUNKS = 64, 2000

def run_sync(job_id: uuid.UUID) -> None:
    """Background job: download a repository and replace its indexed chunks."""
    with SessionLocal() as db:
        job = db.get(SyncJob, job_id)
        source = db.get(Source, job.source_id) if job else None
        if job is None or source is None:
            return
        try:
            files = fetch_repo(source.name)
            items = [(path, i, part) for path, text in files for i, part in enumerate(chunk_text(text, path), 1)][:MAX_CHUNKS]
            db.execute(delete(Chunk).where(Chunk.source_id == source.id))
            for start in range(0, len(items), BATCH):
                batch = items[start:start + BATCH]
                vectors = embed([part for _, _, part in batch])
                db.add_all(Chunk(source_id=source.id, title=f"{path} · part {i}", text=part, embedding=v)
                           for (path, i, part), v in zip(batch, vectors))
                db.commit()
            job.status, job.files, source.status = "Succeeded", len(files), "Healthy"
            job.message = f"Indexed {len(items)} chunks from {len(files)} files"
        except GitHubError as err:
            db.rollback()
            job.status, job.message, source.status = "Failed", str(err), "Needs attention"
        except Exception:
            log.exception("Sync failed for %s", source.name)
            db.rollback()
            job.status, job.message, source.status = "Failed", "Unexpected error while indexing", "Needs attention"
        finally:
            job.finished_at = now()
            db.commit()