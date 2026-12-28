from typing import Literal
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env")
    database_url: str = "postgresql+psycopg://contextops:contextops@localhost:5432/contextops"
    secret_key: str = "dev-only-change-me"
    frontend_origin: str = "http://localhost:3000"
    smtp_host: str = ""  # empty = log reset links instead of emailing them
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "ContextOps <no-reply@contextops.dev>"
    graph_min_similarity: float = 0.6
    session_days: int = 7
    cookie_secure: bool = False  # true in production (HTTPS)
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"  # "none" if the frontend is on another domain
    auto_create_tables: bool = True
    github_token: str = ""  # optional: private repos and higher rate limits
    rerank_backend: str = "cross-encoder"  # or "overlap" for offline tests
    rerank_model: str = "Xenova/ms-marco-MiniLM-L-6-v2"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    gemini_thinking_budget: int = -1  # -1 = model default; 0 turns thinking off on models that allow it
    min_dense_score: float = 0.4  # cosine similarity below this is treated as "not relevant"; tune with the Evaluation page
    embedding_backend: str = "fastembed"  # or "hash" for offline tests
    embedding_model: str = "BAAI/bge-small-en-v1.5"

settings = Settings()