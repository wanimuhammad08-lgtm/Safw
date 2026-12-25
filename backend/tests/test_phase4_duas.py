"""
DeenGuide Phase 4 — Automated Verification Suite
Tests the Dua Provider, Hisnul Muslim Corpus, Provenance Chains, and Daily Rotation.
"""

import json
import pytest
import anyio
from backend.services.dua_service import dua_service, verified_entry
from backend.services.providers.dua_provider import AuthenticatedDuaProvider
from backend.services.providers.source_registry import SourceRegistryService


def test_hisnul_muslim_source_registry():
    """Verify hisnul-muslim is registered as Tier 2 authority in Source Registry."""
    registry = SourceRegistryService()
    assert registry.verify_source("hisnul-muslim") is True
    meta = registry.get_source_metadata("hisnul-muslim")
    assert meta["authority_level"] == 2
    assert meta["type"] == "dua_compilation"


def test_duas_categories_structure():
    """Verify that categories are loaded with complete metadata."""
    provider = AuthenticatedDuaProvider()
    categories = provider.get_categories()
    assert len(categories) > 0, "No categories returned"
    
    for cat in categories:
        assert "id" in cat
        assert "title" in cat
        assert len(cat["title"].strip()) > 0
        assert "topic_count" in cat
        assert cat["topic_count"] >= 1


def test_dua_library_matches_reviewed_records_and_sources():
    evidence = json.loads(dua_service.EVIDENCE_PATH.read_text(encoding="utf-8"))
    corrections = json.loads(dua_service.READINGS_PATH.read_bytes())["entries"]
    topics = json.loads(dua_service.RAW_PATH.read_bytes())["English"]
    assert set(dua_service.duas) == set(evidence["entries"])
    for topic in topics:
        for raw in topic["TEXT"]:
            proof = verified_entry(topic["ID"], raw, evidence)
            item = dua_service.get_dua(raw["ID"])
            if not proof:
                assert item is None
                continue
            assert item["arabic"] == raw.get("ARABIC_TEXT", raw.get("Text"))
            review = corrections.get(str(raw["ID"]), {})
            if review:
                assert review["raw_sha256"] == proof["raw_sha256"]
                assert review["english_urn"] and review["body_sha256"]
                assert item["reading_url"] == f"https://sunnah.com/hisn:{raw['ID']}"
            assert item["translation"] == review.get("translation", raw["TRANSLATED_TEXT"])
            original_latin = raw.get("LANGUAGE_ARABIC_TRANSLATED_TEXT", "")
            assert item["transliteration"] == review.get("transliteration", original_latin)
            assert item["reading_instruction"] == (original_latin if proof.get("reading_instruction") else "")
            assert item["grade"] == proof["grade"] in ("Sahih", "Hasan")
            assert item["grade_authority"] == proof["grade_authority"]
            assert item["source_url"] == proof["source_url"]
            assert item["reference"] == proof["reference"]
            assert item["source_key"] == "hisnul-muslim"
            assert item["grade_source"] == "sunnah-api"
            assert item["checked"] and item["grade_version"]


def test_each_reading_is_complete_or_documented_as_guidance():
    from backend.build_dua_readings import GUIDANCE
    ids = [d["id"] for t in dua_service.topics.values() for d in t["duas"]]
    assert len(ids) == len(set(ids)) == len(dua_service.duas)
    for item in dua_service.duas.values():
        assert item["translation"].strip() and item["grade_authority"].strip()
        latin = item["transliteration"].strip()
        assert bool(latin) == (item["id"] not in GUIDANCE)
        assert bool(item.get("guidance")) == (item["id"] in GUIDANCE)
        assert latin != "--" and item["translation"].strip()[:26] not in latin
        assert bool(item.get("evening_translation")) == bool(item.get("evening_transliteration"))
    for number in (22, 75, 76, 99, 100, 101, 138, 142, 214, 238, 239):
        assert dua_service.get_dua(number)["transliteration"].strip()
    for number in (77, 78, 80, 81):
        item = dua_service.get_dua(number)
        assert item["evening_transliteration"] != item["transliteration"]
        assert item["evening_translation"] != item["translation"]
    assert "reached the morning" not in dua_service.get_dua(77)["transliteration"]
    assert "Allāhu Akbar" not in dua_service.get_dua(239)["translation"]
    assert dua_service.get_dua(69)["partial_repeat"]


def test_readings_reproduce_from_the_reviewed_sunnah_cache(populated_sunnah_index):
    from backend.build_dua_readings import build
    assert build() == json.loads(dua_service.READINGS_PATH.read_bytes())


def test_change_to_reviewed_text_or_context_requires_review():
    evidence = json.loads(dua_service.EVIDENCE_PATH.read_text(encoding="utf-8"))
    topics = json.loads(dua_service.RAW_PATH.read_bytes())["English"]
    topic, raw = next((t, d) for t in topics for d in t["TEXT"] if str(d["ID"]) in evidence["entries"])
    assert verified_entry(topic["ID"], raw, evidence)
    assert verified_entry(topic["ID"], {**raw, "TRANSLATED_TEXT": ""}, evidence) is None
    assert verified_entry(None, raw, evidence) is None
    evidence["entries"][str(raw["ID"])]["grade"] = ""
    assert verified_entry(topic["ID"], raw, evidence) is None


@pytest.mark.anyio
async def test_duas_by_category_provenance():
    """Verify duas retrieved by category enforce Golden Rule Tier 2 provenance."""
    provider = AuthenticatedDuaProvider()
    categories = provider.get_categories()
    first_cat_id = categories[0]["id"]
    
    duas = await provider.get_duas_by_category(category=first_cat_id)
    assert len(duas) >= 1, f"Expected duas in category {first_cat_id}"
    
    for dua in duas:
        assert len(dua.arabic.strip()) > 0
        assert len(dua.translation.strip()) > 0
        assert len(dua.reference.strip()) > 0
        # Golden Rule Provenance checks
        assert dua.provenance is not None
        assert dua.provenance.authority_level == 2
        assert dua.provenance.source_key == "hisnul-muslim"
        assert dua.provenance.grading in ["Sahih", "Hasan", "Good", "Authentic"]


@pytest.mark.anyio
async def test_daily_dua_rotation():
    """Verify daily rotating dua is deterministic, non-empty, and has full provenance."""
    provider = AuthenticatedDuaProvider()
    
    # Test day 1 seed
    daily_1 = await provider.get_daily_dua(date_seed=20260910)
    assert daily_1 is not None
    assert len(daily_1.arabic.strip()) > 0
    assert len(daily_1.translation.strip()) > 0
    assert daily_1.provenance.authority_level == 2
    assert daily_1.provenance.source_key == "hisnul-muslim"

    # Test day 2 seed produces distinct rotation
    daily_2 = await provider.get_daily_dua(date_seed=20260911)
    assert daily_2 is not None
    assert daily_2.id != daily_1.id or daily_2.title != daily_1.title
