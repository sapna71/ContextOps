import httpx
import pytest
from fastapi import HTTPException
from pytest import MonkeyPatch
from app.config import settings
from app.llm import generate

def reply(status: int, body: dict[str, object]):
    return lambda *a, **k: httpx.Response(status, json=body, request=httpx.Request("POST", "http://x"))

def test_errors_are_specific(monkeypatch: MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "gemini_api_key", "k")
    monkeypatch.setattr("app.llm.httpx.post", reply(400, {"error": {"message": "API key not valid."}}))
    with pytest.raises(HTTPException) as err:
        generate("q", [("t", "x")])
    assert err.value.status_code == 502 and "API key not valid" in err.value.detail
    monkeypatch.setattr("app.llm.httpx.post", reply(200, {"candidates": [{"finishReason": "SAFETY"}]}))
    with pytest.raises(HTTPException) as blocked:
        generate("q", [("t", "x")])
    assert "SAFETY" in blocked.value.detail

def test_success(monkeypatch: MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "gemini_api_key", "k")
    monkeypatch.setattr("app.llm.httpx.post", reply(200, {"candidates": [{"content": {"parts": [{"text": "hi [1]"}]}}]}))
    assert generate("q", [("t", "x")]) == "hi [1]"