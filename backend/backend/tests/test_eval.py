import uuid
from pytest import MonkeyPatch
from fastapi.testclient import TestClient
from app.main import app

def test_evaluation_flow() -> None:
    creds = {"name": "Tester", "email": f"{uuid.uuid4().hex}@contextops.dev", "password": "password123"}
    with TestClient(app) as c:
        assert c.post("/auth/register", json=creds).status_code == 201
        assert c.post("/eval/run", json={"k": 5}).status_code == 400
        files = {"file": ("retry.md", b"Payments retry with idempotency keys.", "text/markdown")}
        assert c.post("/sources/upload", files=files).status_code == 201
        bad = {"question": "How do retries work?", "source": "missing.md"}
        assert c.post("/eval/cases", json=bad).status_code == 400
        good = {"question": "idempotency keys", "source": "retry.md", "contains": "idempotency"}
        case = c.post("/eval/cases", json=good)
        assert case.status_code == 201 and len(c.get("/eval/cases").json()) == 1
        res = c.post("/eval/run", json={"k": 5}).json()
        assert {r["mode"] for r in res} == {"bm25", "dense", "hybrid", "rrf", "rerank"}
        assert all(r["recall"] == 1.0 and r["mrr"] == 1.0 and r["ndcg"] == 1.0 for r in res)
        assert len(c.get("/eval/runs").json()) == 5
        assert c.delete(f"/eval/cases/{case.json()['id']}").status_code == 204

def test_faithfulness(monkeypatch: MonkeyPatch) -> None:
    monkeypatch.setattr("app.routers.evaluation.settings.gemini_api_key", "test")
    monkeypatch.setattr("app.routers.evaluation.generate", lambda q, p: "Use keys [1].")
    monkeypatch.setattr("app.routers.evaluation.judge_faithfulness", lambda a, p: 0.5)
    creds = {"name": "T", "email": f"{uuid.uuid4().hex}@contextops.dev", "password": "password123"}
    with TestClient(app) as c:
        assert c.post("/auth/register", json=creds).status_code == 201
        c.post("/sources/upload", files={"file": ("retry.md", b"Payments retry with idempotency keys.", "text/markdown")})
        c.post("/eval/cases", json={"question": "idempotency keys", "source": "retry.md"})
        res = {r["mode"]: r for r in c.post("/eval/run", json={"k": 5, "faithfulness": True}).json()}
        assert res["rerank"]["faithfulness"] == 0.5 and res["bm25"]["faithfulness"] is None
        monkeypatch.setattr("app.routers.evaluation.settings.gemini_api_key", "")
        assert c.post("/eval/run", json={"k": 5, "faithfulness": True}).status_code == 400