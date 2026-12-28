import uuid
from app.bm25 import make_index, search, snippet, tokens

def rows(*texts: str) -> list[tuple[uuid.UUID, str, str, str]]:
    return [(uuid.uuid4(), f"doc{i}", "s", t) for i, t in enumerate(texts)]

def test_rare_terms_outrank_common_ones() -> None:
    idx = make_index(rows("retry policy", "retry retry logging", "idempotency keys for payments"))
    assert search(idx, "idempotency", 5)[0][0] == 2
    assert {i for i, _ in search(idx, "retry", 5)} == {0, 1}
    assert search(idx, "the", 5) == []

def test_tokens_and_snippet() -> None:
    assert tokens("The Payments are retried") == ["payment", "retried"]
    assert "idempotency" in snippet("x " * 200 + "idempotency keys", ["idempotency"])