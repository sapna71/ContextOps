import re
from functools import lru_cache
from .config import settings

@lru_cache
def _model():
    from fastembed.rerank.cross_encoder import TextCrossEncoder
    return TextCrossEncoder(settings.rerank_model)

def _words(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", text.lower()))

def rerank_scores(query: str, texts: list[str]) -> list[float]:
    """Relevance of each text to the query. 'overlap' is an offline stand-in for tests."""
    if not texts:
        return []
    if settings.rerank_backend == "overlap":
        q = _words(query)
        return [len(q & _words(t)) / len(q) if q else 0.0 for t in texts]
    return [float(s) for s in _model().rerank(query, texts)]