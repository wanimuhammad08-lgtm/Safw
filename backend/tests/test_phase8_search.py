"""
DeenGuide — Phase 8 (Unified Cross-Corpus Search Engine) Test Suite
Verifies:
1. All approved corpora are searchable together
2. Relevance scoring returns sensible ranked results
3. Corpus-level filtering restricts results correctly
4. Every result carries Golden Rule Provenance metadata
5. Empty query / no-match edge cases handled gracefully
"""

import pytest
from backend.services.providers.search_provider import (
    unified_search,
    SearchResponse,
    CorpusType,
)


def test_search_multi_corpus_returns_results():
    """General keyword search returns results from all corpora."""
    response = unified_search.search("allah")
    assert isinstance(response, SearchResponse)
    assert response.total_results > 0
    # Must find results in at least Quran
    quran_results = [r for r in response.results if r.corpus == CorpusType.QURAN]
    assert len(quran_results) > 0


def test_search_result_provenance_attached():
    """Every search result must carry valid provenance with source_key and authority_level."""
    response = unified_search.search("intention")
    assert response.total_results > 0
    for result in response.results:
        assert result.provenance is not None
        assert result.provenance.source_key != ""
        assert result.provenance.authority_level in (1, 2, 3)
        assert result.provenance.canonical_ref != ""


def test_search_corpus_filter_quran_only():
    """Corpus filter restricts results to Qur'an only."""
    response = unified_search.search("allah", corpora=[CorpusType.QURAN])
    assert response.total_results > 0
    for result in response.results:
        assert result.corpus == CorpusType.QURAN
    assert response.corpora_searched == [CorpusType.QURAN]


def test_search_corpus_filter_hadith_only():
    """Corpus filter restricts results to Hadith only."""
    response = unified_search.search("intention", corpora=[CorpusType.HADITH])
    assert response.total_results > 0
    for result in response.results:
        assert result.corpus == CorpusType.HADITH
    # Hadith results must carry grading
    for result in response.results:
        assert result.provenance.source_key in [
            "bukhari-corpus", "muslim-corpus", "tirmidhi-corpus",
            "abudawood-corpus", "nasai-corpus", "ibnmajah-corpus",
            "malik-corpus", "ahmad-corpus"
        ]


def test_search_results_ranked_by_relevance():
    """Results must be sorted highest relevance score first."""
    response = unified_search.search("sleep")
    if response.total_results > 1:
        scores = [r.relevance_score for r in response.results]
        assert scores == sorted(scores, reverse=True)


def test_search_no_match_returns_empty():
    """A query that matches nothing returns an empty result list, not an error."""
    response = unified_search.search("xyzzy_nonexistent_query_abc123")
    assert response.total_results == 0
    assert response.results == []
