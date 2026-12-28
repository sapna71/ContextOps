import uuid
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pytest import MonkeyPatch
from app.main import app

JSON = '{"summary":"Retries doubled load","likely_cause":"Missing idempotency key","timeline":[],"findings":[{"text":"Duplicate charges","citations":[1]}],"actions":["Add keys"]}'

def signed_in(c: TestClient) -> None:
    creds = {"name": "T", "email": f"{uuid.uuid4().hex}@contextops.dev", "password": "password123"}
    assert c.post("/auth/register", json=creds).status_code == 201
    files = {"file": ("retry.md", b"Payment retry limit and idempotency keys prevent duplicate charges.", "text/markdown")}
    assert c.post("/sources/upload", files=files).status_code == 201

def test_impact(monkeypatch: MonkeyPatch) -> None:
    with TestClient(app) as c:
        signed_in(c)
        monkeypatch.setattr("app.routers.analysis.generate", lambda *a, **k: "Check retries [1].")
        res = c.post("/impact", json={"change": "raise payment retry limit", "path": "retry.py"}).json()
        assert res["items"][0]["source"] == "retry.md" and res["summary"] == "Check retries [1]."

        def no_key(*a: object, **k: object) -> str:
            raise HTTPException(503, "GEMINI_API_KEY is not set on the server")
        monkeypatch.setattr("app.routers.analysis.generate", no_key)
        res = c.post("/impact", json={"change": "raise payment retry limit"}).json()
        assert res["items"] and "unavailable" in res["summary"]

def test_incident_investigation(monkeypatch: MonkeyPatch) -> None:
    with TestClient(app) as c:
        signed_in(c)
        monkeypatch.setattr("app.routers.analysis.generate", lambda *a, **k: JSON)
        body = {"description": "Duplicate charges after retry limit change", "severity": "SEV-1"}
        res = c.post("/incidents/investigate", json=body).json()
        assert res["severity"] == "SEV-1" and res["findings"][0]["citations"] == [1] and res["evidence"]
        monkeypatch.setattr("app.routers.analysis.generate", lambda *a, **k: "not json")
        assert c.post("/incidents/investigate", json=body).status_code == 502

def test_parse_tolerates_fences_and_string_citations() -> None:
    from app.routers.analysis import parse_analysis
    raw = '```json\n{"summary":"s","likely_cause":null,"timeline":[{"when":"10:00","event":"e","citation":"[2]"}],"findings":[{"text":"f","citations":["1","[3]"]}],"actions":"restart"}\n```'
    a = parse_analysis(raw)
    assert a and a.timeline[0].citation == 2 and a.findings[0].citations == [1, 3] and a.actions == ["restart"] and a.likely_cause == ""
    assert parse_analysis("nope") is None