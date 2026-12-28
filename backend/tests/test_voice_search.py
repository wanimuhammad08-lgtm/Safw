import struct
from pathlib import Path
from dotenv import load_dotenv
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
from services import voice_search as voice

app = FastAPI()
app.include_router(voice.router)
client = TestClient(app)
url = "/quran/voice-search?language=en"
headers = {"Content-Type": "audio/wav"}
clip = struct.pack("<4sI8sIHHIIHH4sI", b"RIFF", 8036, b"WAVEfmt ", 16,
                   1, 1, 16000, 32000, 2, 16, b"data", 8000) + b"x" * 8000


@pytest.fixture(autouse=True)
def setup(monkeypatch):
    voice._attempts.clear()
    app.dependency_overrides[voice.history_owner] = lambda: "account:test"
    fake = SimpleNamespace(create=lambda **kw: SimpleNamespace(text="Chapter 2", segments=[]))
    monkeypatch.setattr(voice, "groq", SimpleNamespace(audio=SimpleNamespace(transcriptions=fake)))
    yield
    app.dependency_overrides.clear()


@pytest.mark.parametrize("owner", [None, "guest:test"])
def test_requires_account(owner):
    app.dependency_overrides[voice.history_owner] = lambda: owner
    assert client.post(url, content=clip, headers=headers).status_code == 401


def test_validate_audio():
    for data, status in [(b"wrong", 422), (clip[:44]+bytes(8000), 422),
                         (bytes(voice.MAX_BYTES+1), 413)]:
        assert client.post(url, content=data, headers=headers).status_code == status
    assert client.post(url, content=clip).status_code == 415
    assert client.post(url[:-2]+"fr", content=clip, headers=headers).status_code == 422


def test_draft_no_cache_limit():
    for _ in range(5):
        result = client.post(url, content=clip, headers=headers)
        assert result.json() == {"text": "Chapter 2"}
        assert "no-store" in result.headers["cache-control"]
    assert client.post(url, content=clip, headers=headers).status_code == 429


def test_silence_and_provider_error(monkeypatch):
    def silent(**kw):
        return SimpleNamespace(text="ignored", segments=[{"no_speech_prob": 0.9}])

    monkeypatch.setattr(voice.groq.audio.transcriptions, "create", silent)
    assert client.post(url, content=clip, headers=headers).status_code == 422
    monkeypatch.setattr(voice.groq.audio.transcriptions, "create", None)
    assert client.post(url, content=clip, headers=headers).status_code == 503
