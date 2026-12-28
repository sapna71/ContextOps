import uuid
from fastapi.testclient import TestClient
from pytest import MonkeyPatch
from app.main import app

def test_ask_with_citations_and_history(monkeypatch: MonkeyPatch) -> None:
    monkeypatch.setattr("app.routers.ask.generate", lambda q, passages: f"Use idempotency keys [1]. ({len(passages)} sources)")
    creds = {"name": "Tester", "email": f"{uuid.uuid4().hex}@contextops.dev", "password": "password123"}
    with TestClient(app) as c:
        assert c.post("/ask", json={"question": "anything"}).status_code == 401
        assert c.post("/auth/register", json=creds).status_code == 201
        empty = c.post("/ask", json={"question": "retry policy?"}).json()
        assert empty["citations"] == [] and "could not find" in empty["answer"]
        files = {"file": ("retry.md", b"Payments retry with idempotency keys.", "text/markdown")}
        assert c.post("/sources/upload", files=files).status_code == 201
        res = c.post("/ask", json={"question": "How do payments retry?"}).json()
        assert "[1]" in res["answer"] and res["citations"][0]["source"] == "retry.md"
        hist = c.get("/ask/history").json()
        assert len(hist) == 2 and hist[0]["question"] == "How do payments retry?"