import hashlib, math, re
from functools import lru_cache
from .config import settings

DIM = 384  # matches Chunk.embedding and bge-small

@lru_cache
def _model():
    from fastembed import TextEmbedding
    return TextEmbedding(settings.embedding_model)

def _hash_embed(text: str) -> list[float]:
    """Offline fallback for tests: hashed bag of words. Not semantic."""
    vec = [0.0] * DIM
    for w in re.findall(r"[a-z0-9]+", text.lower()):
        vec[int(hashlib.md5(w.encode()).hexdigest(), 16) % DIM] += 1.0
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [v / norm for v in vec]

QUERY_PREFIX = "Represent this sentence for searching relevant passages: "  # recommended for BGE retrieval

def embed_query(text: str) -> list[float]:
    if settings.embedding_backend == "hash":
        return _hash_embed(text)
    return embed([QUERY_PREFIX + text])[0]

def embed(texts: list[str]) -> list[list[float]]:
    if settings.embedding_backend == "hash":
        return [_hash_embed(t) for t in texts]
    return [e.tolist() for e in _model().embed(texts)]