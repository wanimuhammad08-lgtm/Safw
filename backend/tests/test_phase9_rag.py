"""
Phase 9 Tests: Grounded RAG AI Assistant
Verifies:
1. Retrieval gate: answers are strictly grounded in authenticated corpora.
2. Anti-hallucination refusal: graceful refusal on queries with no verified sources.
3. Provenance validation: all citations map to approved Source Registry keys.
4. Four Madhhabs neutrality: balanced, sourced presentation of classical fiqh differences.
"""

import pytest
from backend.services.providers.rag_provider import (
    grounded_assistant, GroundedRAGAssistant, RAGResponse, Citation
)
from backend.services.providers.source_registry import source_registry


def test_rag_assistant_grounded_answer_intentions():
    """Verify that an authentic query returns grounded answer with validated citations."""
    response = grounded_assistant.ask("deeds are judged by intentions")

    assert response.refused is False
    assert len(response.citations) >= 1
    assert response.confidence_score > 0.0

    # Ensure Bukhari #1 or Niyyah hadith is in citations
    refs = [c.canonical_ref for c in response.citations]
    assert any("Bukhari" in ref and "1" in ref for ref in refs)

    # Ensure provenance chain matches
    for prov in response.provenance_chain:
        assert source_registry.verify_source(prov.source_key)


def test_rag_assistant_refuses_fabricated_or_irrelevant_query():
    """Assistant MUST refuse gracefully if no authentic sources exist in registry."""
    response = grounded_assistant.ask("superman kryptonite planet earth laser battles")

    assert response.refused is True
    assert "No authenticated Islamic source was found" in response.answer
    assert len(response.citations) == 0
    assert response.confidence_score == 0.0


def test_rag_assistant_refuses_fabricated_hadith_number():
    """Refuse hypothetical or non-existent hadith citations."""
    response = grounded_assistant.ask("secret hadith number 987654 about flying spaceships")

    assert response.refused is True
    assert len(response.citations) == 0


def test_rag_assistant_four_madhhabs_neutrality_asr():
    """Verify Four Madhhabs neutrality for fiqh queries (Asr time difference)."""
    response = grounded_assistant.ask("start of asr prayer time shadow length")

    assert response.refused is False
    assert response.madhhab_differences is not None
    assert len(response.madhhab_differences) == 4

    schools = {r.madhhab: r for r in response.madhhab_differences}
    assert "Hanafi" in schools
    assert "Maliki" in schools
    assert "Shafi'i" in schools
    assert "Hanbali" in schools

    # Classical sources must be cited
    assert "Al-Hidayah" in schools["Hanafi"].classical_source
    assert "Al-Mudawwanah" in schools["Maliki"].classical_source
    assert "Al-Majmu'" in schools["Shafi'i"].classical_source
    assert "Al-Mughni" in schools["Hanbali"].classical_source

    # Answer text must contain neutral presentation
    assert "Hanafi School" in response.answer
    assert "Shafi'i School" in response.answer


def test_rag_assistant_four_madhhabs_wudu_touch():
    """Verify Four Madhhabs neutrality for wudu nullification by skin contact."""
    response = grounded_assistant.ask("does skin to skin touch break wudu")

    assert response.refused is False
    assert response.madhhab_differences is not None
    schools = {r.madhhab for r in response.madhhab_differences}
    assert schools == {"Hanafi", "Maliki", "Shafi'i", "Hanbali"}


def test_rag_citations_strict_source_registry_validation():
    """Verify that every citation attached to any RAG response exists in the Source Registry."""
    queries = ["patience in quran", "fasting ramadan", "dua before sleeping"]

    for q in queries:
        resp = grounded_assistant.ask(q)
        if not resp.refused:
            for c in resp.citations:
                assert source_registry.verify_source(c.source_key)
                meta = source_registry.get_source_metadata(c.source_key)
                assert meta["allowed_for_ai"] is True
                assert c.authority_level in [1, 2, 3]
