import uuid
from datetime import datetime, timezone
from fastapi.testclient import TestClient
from pytest import MonkeyPatch
from app.main import app

def register(c: TestClient) -> dict[str, str]:
    creds = {"name": "Tester", "email": f"{uuid.uuid4().hex}@contextops.dev", "password": "password123"}
    assert c.post("/auth/register", json=creds).status_code == 201
    return creds

def test_overview_graph_settings(monkeypatch: MonkeyPatch) -> None:
    monkeypatch.setattr("app.routers.ask.generate", lambda q, p: "ok [1]")
    with TestClient(app) as c:
        register(c)
        for name, body in (("a.md", b"Payments retry with idempotency keys."), ("b.md", b"Deploy runbook rollback steps.")):
            assert c.post("/sources/upload", files={"file": (name, body, "text/markdown")}).status_code == 201
        assert c.post("/ask", json={"question": "how do payments retry?"}).status_code == 200
        ov = c.get("/overview", params={"days": 7}).json()
        assert ov["sources"] == 2 and ov["healthy"] == 2 and ov["chunks"] >= 2 and ov["queries"] == 1
        assert len(ov["activity"]) == 7 and ov["activity"][-1]["date"] == datetime.now(timezone.utc).date().isoformat()
        assert ov["activity"][-1]["queries"] == 1 and ov["recent_queries"][0]["question"] == "how do payments retry?"
        g = c.get("/graph").json()
        assert sum(n["kind"] == "document" for n in g["nodes"]) == 2 and sum(e["kind"] == "contains" for e in g["edges"]) == 2
        assert c.get("/settings").json()["workspace_name"] == "My Workspace"
        assert c.put("/settings", json={"workspace_name": "Acme", "strategy": "Hybrid + RRF"}).json()["workspace_name"] == "Acme"
        assert c.get("/settings").json()["strategy"] == "Hybrid + RRF"

def test_password_reset(monkeypatch: MonkeyPatch) -> None:
    links: list[str] = []
    monkeypatch.setattr("app.routers.auth.send_reset_email", lambda to, link: links.append(link))
    with TestClient(app) as c:
        creds = register(c)
        assert c.post("/auth/forgot", json={"email": f"nobody{uuid.uuid4().hex}@contextops.dev"}).status_code == 202 and not links
        assert c.post("/auth/forgot", json={"email": creds["email"]}).status_code == 202 and len(links) == 1
        token = links[0].split("token=")[1]
        assert c.post("/auth/reset", json={"token": "x" * 30, "password": "newpassword1"}).status_code == 400
        assert c.post("/auth/reset", json={"token": token, "password": "newpassword1"}).status_code == 200
        assert c.post("/auth/reset", json={"token": token, "password": "another-pass1"}).status_code == 400
        assert c.post("/auth/login", json={"email": creds["email"], "password": creds["password"]}).status_code == 401
        assert c.post("/auth/login", json={"email": creds["email"], "password": "newpassword1"}).status_code == 200