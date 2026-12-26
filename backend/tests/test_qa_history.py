"""Run with a configured local MongoDB. Only random test identities are used."""
import os
import secrets
import sys
from pathlib import Path
from unittest.mock import AsyncMock, Mock

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server
from services import qa_history


def guest():
    return {"X-History-Key": secrets.token_hex(32)}


def test_history_isolation_and_pagination(monkeypatch):
    if not os.getenv("MONGO_URL", "").split("@")[-1].startswith("127.0.0.1:"):
        pytest.skip("Configure a local MongoDB before running the integration test")
    monkeypatch.setattr(server, "retrieve_hadiths_v2", lambda *args, **kwargs: [])
    monkeypatch.setattr(server, "retrieve_duas", lambda *args, **kwargs: [])
    monkeypatch.setattr(server, "generate_answer", AsyncMock(return_value={"answer": "Test response"}))
    monkeypatch.setattr(server, "verified_sources", AsyncMock(return_value=([], [])))
    monkeypatch.setattr(qa_history, "PAGE_SIZE", 2)
    a, b = guest(), guest()
    path = "/api/ai/history"
    with TestClient(server.app) as client:
        try:
            assert client.get(path).status_code == 401
            assert client.delete(path).status_code == 401
            assert client.get(path, headers={"X-History-Key": "short"}).status_code == 401
            for i in range(3):
                payload = {"question": f"History test {i}", "session_id": "shared"}
                result = client.post("/api/ai/ask", headers=a, json=payload)
                assert result.status_code == 200
                assert result.json()["history_saved"]
            assert client.get(path, headers=b).json()["items"] == []
            assert client.delete(path, headers=b).status_code == 204
            response = client.get(path, headers=a)
            assert "no-store" in response.headers["cache-control"]
            page = response.json()
            assert [item["question"] for item in page["items"]] == ["History test 1", "History test 2"]
            assert all("owner" not in item and "_id" not in item for item in page["items"])
            params = {"before": page["before"]}
            assert client.get(path, headers=b, params=params).json()["items"] == []
            older = client.get(path, headers=a, params=params).json()
            assert older["items"][0]["answer"] == "Test response"
            assert older["before"] is None
            assert client.get(path, headers=a, params={"before": "bad"}).status_code == 400
            monkeypatch.setenv("SUPABASE_URL", "https://example.invalid")
            monkeypatch.setenv("SUPABASE_KEY", "test")
            identity = Mock(status_code=401)
            monkeypatch.setattr(qa_history.requests, "get", Mock(return_value=identity))
            invalid = {**a, "Authorization": "Bearer invalid"}
            assert client.get(path, headers=invalid).status_code == 401
            identity.status_code = 200
            identity.json.return_value = {"id": secrets.token_hex(16)}
            assert client.get(path, headers=invalid).json()["items"] == []
        finally:
            assert client.delete(path, headers=a).status_code == 204
        assert client.get(path, headers=a).json()["items"] == []
        monkeypatch.setattr(qa_history, "collection", None)
        assert client.get(path, headers=a).status_code == 503
        assert client.post("/api/ai/ask", headers=a, json=payload).json()["history_saved"] is False
