"""
DeenGuide Phase 3 — Automated Verification Suite
Tests the Hadith Provider, Canonical Collections, Authenticity Grading, and Provenance.
"""

import pytest
import anyio
from backend.services.providers.hadith_provider import AuthenticatedHadithProvider
from backend.services.providers.source_registry import SourceRegistryService


def test_hadith_canonical_collections():
    """Verify all 8 canonical collections exist and are verified in Source Registry."""
    provider = AuthenticatedHadithProvider()
    registry = SourceRegistryService()
    collections = provider.get_canonical_collections()
    
    assert len(collections) == 8
    slugs = {c["slug"] for c in collections}
    expected = {"bukhari", "muslim", "tirmidhi", "abudawud", "nasai", "ibnmajah", "malik", "ahmad"}
    assert expected == slugs

    for c in collections:
        assert len(c["name_ar"].strip()) > 0
        assert registry.verify_source(c["source_key"]) is True
        meta = registry.get_source_metadata(c["source_key"])
        assert meta["authority_level"] == 2  # Tier 2 Hadith Corpus


@pytest.mark.anyio
async def test_hadith_niyyah_provenance_and_grading():
    """Verify Bukhari Hadith #1 (Innamal a'malu bin-niyyat) returns correct text and Sahih grade."""
    provider = AuthenticatedHadithProvider()
    item = await provider.get_hadith(collection="bukhari", hadith_number=1)

    assert item is not None
    assert item.collection == "bukhari"
    assert item.hadith_number == 1
    assert "intentions" in item.english_text.lower()
    assert item.grade == "Sahih"
    
    # Golden Rule Provenance checks
    assert item.provenance is not None
    assert item.provenance.authority_level == 2
    assert item.provenance.source_key == "bukhari-corpus"
    assert item.provenance.grading == "Sahih"


@pytest.mark.anyio
async def test_hadith_unapproved_collection_rejection():
    """Verify unapproved hadith collections are strictly rejected."""
    provider = AuthenticatedHadithProvider()
    item = await provider.get_hadith(collection="unapproved-internet-collection", hadith_number=1)
    assert item is None


@pytest.mark.anyio
async def test_hadith_search_with_provenance():
    """Verify search returns authentic hadiths with complete provenance chains."""
    provider = AuthenticatedHadithProvider()
    results = await provider.search_hadith(query="prayer")
    assert len(results) >= 1

    for r in results:
        assert r.provenance is not None
        assert r.provenance.authority_level == 2
        assert r.grade in ["Sahih", "Hasan", "Da'if"]
