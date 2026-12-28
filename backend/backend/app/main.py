from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text, update
from . import models  # noqa: F401  (registers tables)
from .config import settings
from .db import Base, SessionLocal, engine
from .models import Source, SyncJob
from .routers import analysis, ask, auth, evaluation, search, sources, workspace

@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.cookie_secure and settings.secret_key.startswith(("dev-only", "change-me")):
        raise RuntimeError("Set a strong SECRET_KEY before running with COOKIE_SECURE=true")
    with engine.begin() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
    if settings.auto_create_tables:
        Base.metadata.create_all(engine)
        with engine.begin() as conn:  # column added after day 6; create_all does not alter existing tables
            conn.execute(text("ALTER TABLE eval_runs ADD COLUMN IF NOT EXISTS faithfulness double precision"))
    with SessionLocal() as db:  # jobs cut off by a restart can never finish
        db.execute(update(SyncJob).where(SyncJob.status == "Running").values(status="Failed", message="Interrupted by a server restart"))
        db.execute(update(Source).where(Source.status == "Syncing").values(status="Needs attention"))
        db.commit()
    yield

app = FastAPI(title="ContextOps API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=[settings.frontend_origin], allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])
for r in (auth.router, sources.router, search.router, ask.router, evaluation.router, analysis.router, workspace.router):
    app.include_router(r)

@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}