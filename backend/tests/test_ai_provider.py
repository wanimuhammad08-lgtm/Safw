"""Offline tests for provider failover and refusal when evidence cannot be resolved."""
import asyncio
import json
import time
from unittest.mock import AsyncMock, Mock

import pytest
from fastapi import HTTPException

from services import ai_provider as ai


def ask():
    return asyncio.run(ai.generate_answer("Test question", "simple", "test", ""))


def success():
    return json.dumps({"answer": "test", "explanation": "test", "quran_refs": [{"surah": 1, "ayah": 1}]})


def test_stalled_primary_switches_provider(monkeypatch):
    monkeypatch.setattr(ai, "gemini", object())
    monkeypatch.setattr(ai, "groq", object())
    monkeypatch.setattr(ai, "ATTEMPT_SECONDS", 0.05)
    monkeypatch.setattr(ai, "_flash", lambda *_: time.sleep(0.15) or success())
    backup = Mock(return_value=success())
    monkeypatch.setattr(ai, "_groq", backup)
    assert ask()["answer"] == "test"
    backup.assert_called_once()


def test_invalid_json_and_failures_are_never_returned(monkeypatch):
    monkeypatch.setattr(ai, "gemini", object())
    monkeypatch.setattr(ai, "groq", object())
    primary = Mock(side_effect=["not json", '{"answer":"test","explanation":"test"}'])
    monkeypatch.setattr(ai, "_flash", primary)
    monkeypatch.setattr(ai, "_groq", Mock(side_effect=TimeoutError()))
    with pytest.raises(HTTPException) as err:
        ask()
    assert err.value.status_code == 503
    assert primary.call_count == 2


def test_gemini_only_configuration(monkeypatch):
    monkeypatch.setattr(ai, "gemini", object())
    monkeypatch.setattr(ai, "groq", None)
    monkeypatch.setattr(ai, "_flash", Mock(side_effect=[TimeoutError(), success()]))
    assert ask()["answer"] == "test"


def test_no_response_without_resolved_evidence(monkeypatch):
    monkeypatch.setattr(ai, "answer_sources", AsyncMock(return_value=([], [])))
    with pytest.raises(HTTPException) as err:
        asyncio.run(ai.verified_sources({}, None, []))
    assert err.value.status_code == 422
