import uuid
from fastapi.testclient import TestClient
from app.main import app

def test_auth_upload_search_flow() -> None:
    email = f"{uuid.uuid4().hex}@contextops.dev"
    creds = {"name": "Tester", "email": email, "password": "password123"}
    with TestClient(app) as c:
        assert c.get("/auth/me").status_code == 401
        assert c.post("/auth/register", json=creds).status_code == 201
        assert c.get("/auth/me").json()["email"] == email
        assert c.post("/auth/register", json=creds).status_code == 409
        assert c.post("/auth/login", json={"email": email, "password": "wrong-pass"}).status_code == 401
        files = {"file": ("retry.md", b"Payments retry with idempotency keys.\n\nGateway latency runbook.", "text/markdown")}
        up = c.post("/sources/upload", files=files)
        assert up.status_code == 201 and up.json()["count"] >= 1
        assert c.post("/sources/upload", files={"file": ("x.exe", b"x", "application/octet-stream")}).status_code == 400
        assert c.get("/chunks").json()[0]["source"] == "retry.md"
        hits = c.get("/search", params={"q": "idempotency"}).json()
        assert hits and "idempotency" in hits[0]["snippet"].lower()
        both = c.get("/search/compare", params={"q": "idempotency keys"}).json()
        assert set(both) == {"bm25", "dense", "hybrid", "rrf", "rerank"} and all(both[m] for m in both)
        assert both["rrf"][0]["bm25_rank"] == 1 and both["rrf"][0]["dense_rank"] == 1
        assert c.get("/search", params={"q": "retry", "mode": "bogus"}).status_code == 422
        assert c.post("/sources/reindex").json() == {"indexed": 0}
        assert c.post("/auth/logout").status_code == 204
        assert c.get("/sources").status_code == 401