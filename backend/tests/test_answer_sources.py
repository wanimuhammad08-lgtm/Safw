"""Evidence may only be populated from the reader's sources."""
import sys
from pathlib import Path
from unittest.mock import AsyncMock, Mock

import pytest
from fastapi import HTTPException

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from services import answer_sources as evidence


@pytest.mark.anyio
async def test_missing_references_are_omitted_and_no_neighbor_is_tried(monkeypatch):
    lookup = Mock(return_value=None)
    monkeypatch.setattr(evidence.sunnah_client, "get_hadith", lookup)
    load = AsyncMock(side_effect=HTTPException(502))
    result = await evidence.answer_sources({
        "custom_hadiths": [{"collection": "Sahih al-Bukhari", "number": "1"}, None, {"number": ""}],
        "quran_refs": [{"surah": 1, "ayah": 1}, {"surah": 1, "ayah": 1}, {"surah": 0, "ayah": 0}]
    }, load, [{"collection":"bukhari", "number":"1"}])
    assert result == ([], [])
    lookup.assert_called_once_with("bukhari", "1")
    load.assert_awaited_once_with(1, "en.sahih", "ar.alafasy")


@pytest.mark.anyio
async def test_verified_records_replace_generated_text_and_grades(populated_sunnah_index):
    item = {"collection": "bukhari", "number": "1", "english": "untrusted", "authenticity": "untrusted"}
    records, verses = await evidence.answer_sources({"custom_hadiths": [item, item]}, AsyncMock(), [item])
    original = evidence.sunnah_client.get_hadith("bukhari", "1")
    assert len(records) == 1 and not verses
    for key in ("english", "arabic", "authenticity", "source_url", "narrator"):
        assert records[0][key] == original[key]
    assert records[0]["grade_authority"] == original["grade_text"]


@pytest.mark.anyio
async def test_reference_outside_retrieved_evidence_is_ignored(monkeypatch):
    lookup = Mock()
    monkeypatch.setattr(evidence.sunnah_client, "get_hadith", lookup)
    data = {"custom_hadiths": [{"collection": "bukhari", "number": "1"}]}
    assert await evidence.answer_sources(data, AsyncMock(), []) == ([], [])
    lookup.assert_not_called()


def test_browser_policy(monkeypatch):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from core.web import configure_cors
    monkeypatch.setenv("CORS_ORIGINS", "https://frontend.example")
    monkeypatch.setenv("APP_ENV", "production")
    app = FastAPI()
    configure_cors(app)

    @app.get("/api/ai/history")
    def history():
        return []

    with TestClient(app) as client:
        for origin in ("https://frontend.example", "http://localhost:3000", "https://another.example"):
            response = client.get("/api/ai/history", headers={"Origin": origin})
            assert response.headers.get("access-control-allow-origin") == (origin if origin == "https://frontend.example" else None)
            assert "no-store" in response.headers["cache-control"]
            assert response.headers["x-content-type-options"] == "nosniff"
