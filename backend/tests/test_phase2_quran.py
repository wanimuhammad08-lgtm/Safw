"""
DeenGuide Phase 2 — Automated Verification Suite
Tests the Quran Provider, Uthmani Scripture, Translations, Tafsir, and Provenance.
"""

import pytest
import anyio
from backend.services.providers.quran_foundation import QuranFoundationProvider
from backend.services.providers.source_registry import SourceRegistryService


@pytest.mark.anyio
async def test_quran_chapters_count_and_provenance():
    """Verify that all 114 surahs are retrievable with required metadata."""
    provider = QuranFoundationProvider()
    chapters = await provider.get_chapters()
    assert len(chapters) == 114, f"Expected 114 chapters, got {len(chapters)}"
    
    # Check Surah Al-Fatihah (Chapter 1)
    fatihah = next((c for c in chapters if c.id == 1), None)
    assert fatihah is not None
    assert fatihah.verses_count == 7
    assert fatihah.revelation_place.lower() in ["makkah", "meccan"]

    # Check Surah Al-Baqarah (Chapter 2)
    baqarah = next((c for c in chapters if c.id == 2), None)
    assert baqarah is not None
    assert baqarah.verses_count == 286
    assert baqarah.revelation_place.lower() in ["madinah", "medinan"]


@pytest.mark.anyio
async def test_quran_verse_uthmani_and_provenance():
    """Verify verse retrieval produces authentic Uthmani script and Tier 1 provenance."""
    provider = QuranFoundationProvider()
    verse = await provider.get_verse(chapter_id=1, verse_id=1)
    
    assert verse.verse_key == "1:1"
    assert len(verse.text_uthmani.strip()) > 0
    # Provenance Golden Rule checks
    assert verse.provenance is not None
    assert verse.provenance.authority_level == 1  # Tier 1 Scripture
    assert verse.provenance.source_key == "quran-uthmani"


def test_quran_source_registry_registration():
    """Ensure quran-foundation and quran-uthmani sources exist in authoritative registry."""
    registry = SourceRegistryService()
    assert registry.verify_source("quran-foundation") is True
    assert registry.verify_source("quran-uthmani") is True
    
    uthmani_meta = registry.get_source_metadata("quran-uthmani")
    assert uthmani_meta["authority_level"] == 1
    assert uthmani_meta["type"] == "quran_corpus"

    foundation_meta = registry.get_source_metadata("quran-foundation")
    assert foundation_meta["authority_level"] == 3
    assert foundation_meta["type"] == "api_provider"
