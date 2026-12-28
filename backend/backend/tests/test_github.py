import uuid
from fastapi.testclient import TestClient
from pytest import MonkeyPatch
from app.github import GitHubError, wanted
from app.main import app

def test_wanted_filters_noise() -> None:
    assert wanted("README.md") and wanted("src/app.py")
    assert not wanted("node_modules/x/index.js") and not wanted("package-lock.json") and not wanted("logo.png")

def test_connect_sync_and_failure(monkeypatch: MonkeyPatch) -> None:
    files = [("README.md", "Retries need idempotency keys."), ("src/retry.py", "def retry():\n    return 3")]
    monkeypatch.setattr("app.sync.fetch_repo", lambda name: files)
    creds = {"name": "Tester", "email": f"{uuid.uuid4().hex}@contextops.dev", "password": "password123"}
    with TestClient(app) as c:
        assert c.post("/auth/register", json=creds).status_code == 201
        assert c.post("/sources/github", json={"repo": "not a repo"}).status_code == 422
        res = c.post("/sources/github", json={"repo": "acme/payments"})
        assert res.status_code == 202 and res.json()["status"] == "Syncing"
        assert c.post("/sources/github", json={"repo": "acme/payments"}).status_code == 409
        source = next(s for s in c.get("/sources").json() if s["name"] == "acme/payments")
        assert source["status"] == "Healthy" and source["count"] >= 2
        assert c.get("/sources/jobs").json()[0]["status"] == "Succeeded"
        assert any("idempotency" in h["snippet"].lower() for h in c.get("/search", params={"q": "idempotency"}).json())

        def boom(name: str) -> list[tuple[str, str]]:
            raise GitHubError("Repository not found.")
        monkeypatch.setattr("app.sync.fetch_repo", boom)
        assert c.post(f"/sources/{source['id']}/sync").status_code == 202
        failed = next(s for s in c.get("/sources").json() if s["id"] == source["id"])
        assert failed["status"] == "Needs attention"
        assert c.get("/sources/jobs").json()[0]["message"] == "Repository not found."