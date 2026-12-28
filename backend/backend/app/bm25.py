"""BM25 keyword ranking over a user's chunks, computed in-process (true BM25, unlike Postgres ts_rank)."""
import math
import re
import uuid
from collections import Counter
from dataclasses import dataclass
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from .models import Chunk, Source

STOP = frozenset("a an and are as at be by do does for from how i in is it of on or that the this to was what when where which with".split())
K1, B, MAX_CHUNKS = 1.5, 0.75, 20000

def tokens(text: str) -> list[str]:
    words = re.findall(r"[a-z0-9]+", text.lower())
    return [w[:-1] if len(w) > 3 and w.endswith("s") else w for w in words if w not in STOP]

@dataclass
class Index:
    ids: list[uuid.UUID]
    titles: list[str]
    sources: list[str]
    texts: list[str]
    tf: list[Counter[str]]
    lengths: list[int]
    df: Counter[str]
    avg: float

def make_index(rows: list[tuple[uuid.UUID, str, str, str]]) -> Index:
    tf = [Counter(tokens(f"{title} {text}")) for _, title, _, text in rows]
    df: Counter[str] = Counter()
    for counts in tf:
        df.update(counts.keys())
    lengths = [sum(c.values()) for c in tf]
    return Index([r[0] for r in rows], [r[1] for r in rows], [r[2] for r in rows], [r[3] for r in rows],
                 tf, lengths, df, (sum(lengths) / len(lengths)) if lengths else 1.0)

_cache: dict[tuple[str, int, int], Index] = {}

def build(db: Session, owner_id: uuid.UUID) -> Index | None:
    """Index for this user's chunks, rebuilt only when their corpus changes. None if empty or too large."""
    owned = Source.owner_id == owner_id
    n, size = db.execute(select(func.count(), func.coalesce(func.sum(func.length(Chunk.text)), 0))
                         .select_from(Chunk).join(Source, Source.id == Chunk.source_id).where(owned)).one()
    if n == 0 or n > MAX_CHUNKS:
        return None
    key = (str(owner_id), int(n), int(size))
    if key not in _cache:
        for old in [k for k in _cache if k[0] == key[0]]:
            del _cache[old]
        rows = db.execute(select(Chunk.id, Chunk.title, Source.name, Chunk.text)
                          .join(Source, Source.id == Chunk.source_id).where(owned)).all()
        _cache[key] = make_index([(r[0], r[1], r[2], r[3]) for r in rows])
    return _cache[key]

def search(idx: Index, query: str, k: int) -> list[tuple[int, float]]:
    terms, total = set(tokens(query)), len(idx.ids)
    scored: list[tuple[int, float]] = []
    for i, counts in enumerate(idx.tf):
        score = 0.0
        for t in terms:
            f = counts.get(t, 0)
            if f:
                idf = math.log(1 + (total - idx.df[t] + 0.5) / (idx.df[t] + 0.5))
                score += idf * f * (K1 + 1) / (f + K1 * (1 - B + B * idx.lengths[i] / idx.avg))
        if score > 0:
            scored.append((i, score))
    return sorted(scored, key=lambda x: x[1], reverse=True)[:k]

def snippet(text: str, query_tokens: list[str]) -> str:
    lower = text.lower()
    hits = [p for p in (lower.find(t) for t in query_tokens) if p >= 0]
    start = max(0, min(hits, default=0) - 80)
    return ("…" if start else "") + text[start:start + 240]