"""Exercise the production persistence adapter without accounts or external requests."""
import asyncio
import hashlib
import secrets
from unittest.mock import Mock

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from services import qa_history, verse_notes, supabase_storage


@pytest.fixture
def api(monkeypatch):
    monkeypatch.setenv("SAFW_STORAGE", "supabase")
    monkeypatch.setenv("SUPABASE_URL", "https://storage.invalid")
    monkeypatch.setenv("SUPABASE_KEY", "public-test-key")
    # Match the production module state even if other tests loaded local MongoDB first.
    monkeypatch.setattr(qa_history, "_client", None)
    monkeypatch.setattr(qa_history, "collection", None)
    app = FastAPI()
    app.include_router(qa_history.router)
    app.include_router(verse_notes.router)
    calls = []
    responses = []

    async def request(self, method, url, **kwargs):
        calls.append((method, url, kwargs))
        status, body = responses.pop(0)
        return httpx.Response(status, json=body, request=httpx.Request(method, url))

    monkeypatch.setattr(httpx.AsyncClient, "request", request)
    with TestClient(app) as client:
        yield client, calls, responses


def test_private_reads_require_verified_identity(api, monkeypatch):
    client, calls, responses = api
    key = secrets.token_hex(32)
    headers = {"X-History-Key": key}
    path = "/ai/history"
    assert client.get(path).status_code == 401
    assert client.get(path, headers={"X-History-Key": "bad"}).status_code == 401
    identity = Mock(status_code=401)
    auth = Mock(return_value=identity)
    monkeypatch.setattr(qa_history.requests, "get", auth)
    signed_in = {**headers, "Authorization": "Bearer test-session"}
    assert client.get(path, headers=signed_in).status_code == 401
    assert not calls
    responses.append((200, []))
    assert client.get(path, headers=headers).json()["items"] == []
    _, url, guest = calls.pop()
    assert url == "https://storage.invalid/rest/v1/safw_items"
    assert guest["params"]["owner"] == "eq.guest:" + hashlib.sha256(key.encode()).hexdigest()
    assert guest["headers"]["X-History-Key"] == key
    assert "Authorization" not in guest["headers"]
    identity.status_code = 200
    identity.json.return_value = {"id": "verified-user"}
    responses.append((200, []))
    result = client.get(path + "?user_id=ignored", headers=signed_in)
    assert result.status_code == 200
    assert "no-store" in result.headers["cache-control"]
    assert auth.call_args.args[0] == "https://storage.invalid/auth/v1/user"
    _, _, account = calls.pop()
    assert account["params"]["owner"] == "eq.account:verified-user"
    assert account["headers"]["Authorization"] == signed_in["Authorization"]
    assert "X-History-Key" not in account["headers"]


def test_conflicting_writes_and_database_errors(api):
    client, calls, responses = api
    headers = {"X-History-Key": secrets.token_hex(32)}
    path = "/quran/notes/1/1"
    responses.extend([(409, {}), (200, []), (503, {"detail": "internal upstream failure"})])
    assert client.put(path, headers=headers, json={"text": "test"}).status_code == 409
    revision = secrets.token_hex(16)
    edit = client.put(path, headers=headers, json={"text": "edit", "revision": revision})
    assert edit.status_code == 409
    assert calls[1][0] == "PATCH"
    assert calls[1][2]["params"]["revision"] == "eq." + revision
    assert calls[1][2]["params"]["ref"] == "eq.1:1"
    result = client.get("/quran/notes", headers=headers)
    assert result.status_code == 503
    assert "internal upstream failure" not in result.text


def test_reading_position_is_scoped_and_can_be_cleared(api):
    client, calls, responses = api
    headers = {"X-History-Key": secrets.token_hex(32)}
    path = "/quran/reading-places"
    responses.extend([(200, []), (200, [{"ref": "2", "payload": {"key": "1:1"}}]), (200, [])])
    assert client.put(path + "/2", headers=headers, json={"surah": 1, "ayah": 1}).json() == {"key": "1:1"}
    assert client.get(path, headers=headers).json() == {"places": [None, "1:1", None]}
    assert client.put(path + "/2", headers=headers).json() == {"key": None}
    initial, read, cleared = (call[2] for call in calls)
    assert initial["json"]["owner"] == cleared["json"]["owner"]
    assert read["params"]["owner"] == "eq." + initial["json"]["owner"]
    assert "resolution=merge-duplicates" in initial["headers"]["Prefer"]
    assert cleared["json"]["payload"] == {"key": None}


def test_notes_pagination_across_api_limit(api):
    _, calls, responses = api
    store = supabase_storage.PrivateStore("guest:test", guest=secrets.token_hex(32))
    rows = [{"payload": {"updated": i}} for i in range(501)]
    responses.extend([(200, rows[:500]), (200, rows[500:])])
    assert asyncio.run(store.list_notes())["items"] == list(reversed([r["payload"] for r in rows]))
    assert [call[2]["params"]["offset"] for call in calls] == [0, 500]
