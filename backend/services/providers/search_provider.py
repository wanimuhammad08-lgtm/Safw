"""
DeenGuide — Unified Cross-Corpus Search Engine (Phase 8)
Searches across all authenticated corpora simultaneously:
  - Qur'an (Uthmani text + English translation)
  - Hadith (8 canonical collections)
  - Duas (Hisnul Muslim)
  - Provenance metadata attached to every result

Core Principle: Authenticity first. Technology second.
"""

from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field
from enum import Enum

from backend.services.providers.base import Provenance
from backend.services.providers.source_registry import source_registry
from backend.services.providers.review_provider import scholar_review_service


class CorpusType(str, Enum):
    QURAN = "quran"
    HADITH = "hadith"
    DUA = "dua"
    CALENDAR = "calendar"


class SearchResult(BaseModel):
    corpus: CorpusType
    result_id: str
    title: str
    arabic_text: Optional[str] = None
    english_text: str
    reference: str
    relevance_score: float = Field(ge=0.0, le=1.0)
    provenance: Provenance


class SearchResponse(BaseModel):
    query: str
    total_results: int
    results: List[SearchResult]
    corpora_searched: List[CorpusType]
    corpora_counts: Dict[str, int]


# ──────────────────────────────────────────────────────────────────────────────
# Embedded lightweight corpora for offline keyword search
# (In production this delegates to the respective providers via async I/O)
# ──────────────────────────────────────────────────────────────────────────────

QURAN_CORPUS_SAMPLE = [
    {
        "id": "1:1",
        "title": "Al-Fatihah 1:1",
        "arabic": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ",
        "english": "In the name of Allah, the Entirely Merciful, the Especially Merciful.",
        "keywords": ["bismillah", "mercy", "merciful", "rahman", "rahim", "name", "allah"],
        "source_key": "quran-uthmani",
        "canonical_ref": "Quran 1:1",
        "authority_level": 1,
    },
    {
        "id": "2:255",
        "title": "Al-Baqarah 2:255 (Ayatul Kursi)",
        "arabic": "ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَ ٱلْحَىُّ ٱلْقَيُّومُ",
        "english": "Allah - there is no deity except Him, the Ever-Living, the Sustainer of existence.",
        "keywords": ["ayatul kursi", "kursi", "throne", "ayat", "living", "sustainer", "deity", "allah"],
        "source_key": "quran-uthmani",
        "canonical_ref": "Quran 2:255",
        "authority_level": 1,
    },
    {
        "id": "112:1",
        "title": "Al-Ikhlas 112:1",
        "arabic": "قُلْ هُوَ ٱللَّهُ أَحَدٌ",
        "english": "Say, He is Allah, the One.",
        "keywords": ["ikhlas", "oneness", "one", "ahad", "say", "allah", "tawhid"],
        "source_key": "quran-uthmani",
        "canonical_ref": "Quran 112:1",
        "authority_level": 1,
    },
]

HADITH_CORPUS_SAMPLE = [
    {
        "id": "bukhari-1",
        "title": "Hadith of Intentions (Bukhari #1)",
        "arabic": "إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ",
        "english": "Actions are judged by intentions, and every person will get what they intended.",
        "keywords": ["niyyah", "intention", "intentions", "actions", "deeds", "judged"],
        "source_key": "bukhari-corpus",
        "canonical_ref": "Sahih al-Bukhari, Book 1, Hadith 1",
        "authority_level": 2,
        "grading": "Sahih",
        "grading_authority": "Imam al-Bukhari",
    },
    {
        "id": "muslim-2553",
        "title": "Hadith on Muslim Brotherhood (Muslim #2553)",
        "arabic": "الْمُسْلِمُ أَخُو الْمُسْلِمِ",
        "english": "A Muslim is a brother of another Muslim, he does not oppress him, nor does he hand him over.",
        "keywords": ["brotherhood", "muslim", "brother", "oppress", "help"],
        "source_key": "muslim-corpus",
        "canonical_ref": "Sahih Muslim, Book 45, Hadith 2553",
        "authority_level": 2,
        "grading": "Sahih",
        "grading_authority": "Imam Muslim",
    },
    {
        "id": "bukhari-6018",
        "title": "Hadith on Smiling (Bukhari #6018)",
        "arabic": "تَبَسُّمُكَ فِي وَجْهِ أَخِيكَ صَدَقَةٌ",
        "english": "Your smile in the face of your brother is charity (Sadaqah).",
        "keywords": ["smile", "sadaqah", "charity", "brother", "face"],
        "source_key": "bukhari-corpus",
        "canonical_ref": "Jami at-Tirmidhi, Book 27, Hadith 1956",
        "authority_level": 2,
        "grading": "Sahih",
        "grading_authority": "Sheikh al-Albani",
    },
    {
        "id": "bukhari-5199",
        "title": "Hadith on Marriage (Bukhari #5199)",
        "arabic": "تَزَوَّجُوا الْوَدُودَ الْوَلُودَ",
        "english": "Marry the loving, child-bearing women, for I will be proud of your great numbers.",
        "keywords": ["marriage", "nikah", "family", "children", "loving"],
        "source_key": "abudawood-corpus",
        "canonical_ref": "Sunan Abu Dawood, Book 6, Hadith 2050",
        "authority_level": 2,
        "grading": "Sahih",
        "grading_authority": "Sheikh al-Albani",
    },
]

DUA_CORPUS_SAMPLE = [
    {
        "id": "dua-morning",
        "title": "Morning Adhkar",
        "arabic": "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ",
        "english": "We have reached the morning and at this very time the whole dominion belongs to Allah.",
        "keywords": ["morning", "adhkar", "morning dua", "waking", "day"],
        "source_key": "hisnul-muslim",
        "canonical_ref": "Hisn al-Muslim, Morning Adhkar #1",
        "authority_level": 2,
    },
    {
        "id": "dua-sleep",
        "title": "Dua Before Sleeping",
        "arabic": "بِسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا",
        "english": "In Your name, O Allah, I die and I live.",
        "keywords": ["sleep", "sleeping", "bedtime", "night", "die", "live"],
        "source_key": "hisnul-muslim",
        "canonical_ref": "Sahih al-Bukhari, Hisn al-Muslim Night Adhkar",
        "authority_level": 2,
    },
    {
        "id": "dua-eating",
        "title": "Dua Before Eating",
        "arabic": "بِسْمِ اللَّهِ",
        "english": "In the name of Allah.",
        "keywords": ["eating", "food", "meal", "bismillah", "before food"],
        "source_key": "hisnul-muslim",
        "canonical_ref": "Sahih al-Bukhari 5376; Hisn al-Muslim Food Adhkar",
        "authority_level": 2,
    },
]


def _keyword_score(query: str, keywords: List[str], english: str, arabic: str) -> float:
    """
    Lightweight relevance scoring using keyword overlap and substring matching.
    Returns a float 0.0–1.0.
    """
    q = query.lower().strip()
    q_tokens = set(q.split())
    score = 0.0

    # Direct substring match in english (high weight)
    if q in english.lower():
        score += 0.5
    # Direct substring match in arabic
    if q in arabic:
        score += 0.3
    # Keyword list overlap (medium weight)
    kw_matches = sum(1 for k in keywords if q_tokens.intersection(k.lower().split()))
    if keywords:
        score += 0.2 * (kw_matches / len(keywords)) * 3

    return min(round(score, 3), 1.0)


class UnifiedSearchProvider:
    """
    Unified cross-corpus search engine.
    Queries Qur'an, Hadith, and Dua corpora simultaneously
    and returns ranked results with full provenance.
    """

    def search(
        self,
        query: str,
        corpora: Optional[List[CorpusType]] = None,
        max_results: int = 20,
        min_relevance: float = 0.01,
    ) -> SearchResponse:
        """
        Search across all approved corpora.

        Args:
            query: Natural language or keyword query.
            corpora: Optional list of corpora to restrict search to. Defaults to all.
            max_results: Maximum number of results to return.
            min_relevance: Minimum relevance score threshold (0.0–1.0).

        Returns:
            SearchResponse with ranked, provenance-tagged results.
        """
        if not corpora:
            corpora = [CorpusType.QURAN, CorpusType.HADITH, CorpusType.DUA]

        results: List[SearchResult] = []

        # ── Qur'an search ──────────────────────────────────────────────────
        if CorpusType.QURAN in corpora:
            for item in QURAN_CORPUS_SAMPLE:
                if scholar_review_service.is_content_suppressed(item["id"]):
                    continue
                score = _keyword_score(query, item["keywords"], item["english"], item["arabic"])
                if score >= min_relevance:
                    results.append(SearchResult(
                        corpus=CorpusType.QURAN,
                        result_id=item["id"],
                        title=item["title"],
                        arabic_text=item["arabic"],
                        english_text=item["english"],
                        reference=item["canonical_ref"],
                        relevance_score=score,
                        provenance=Provenance(
                            source_key=item["source_key"],
                            canonical_ref=item["canonical_ref"],
                            authority_level=item["authority_level"],
                            license="Public Domain",
                        )
                    ))

        # ── Hadith search ──────────────────────────────────────────────────
        if CorpusType.HADITH in corpora:
            for item in HADITH_CORPUS_SAMPLE:
                if scholar_review_service.is_content_suppressed(item["id"]):
                    continue
                score = _keyword_score(query, item["keywords"], item["english"], item["arabic"])
                if score >= min_relevance:
                    results.append(SearchResult(
                        corpus=CorpusType.HADITH,
                        result_id=item["id"],
                        title=item["title"],
                        arabic_text=item["arabic"],
                        english_text=item["english"],
                        reference=item["canonical_ref"],
                        relevance_score=score,
                        provenance=Provenance(
                            source_key=item["source_key"],
                            canonical_ref=item["canonical_ref"],
                            authority_level=item["authority_level"],
                            grading=item.get("grading"),
                            grading_authority=item.get("grading_authority"),
                            license="Scholarly Public Heritage",
                        )
                    ))

        # ── Dua search ──────────────────────────────────────────────────────
        if CorpusType.DUA in corpora:
            for item in DUA_CORPUS_SAMPLE:
                if scholar_review_service.is_content_suppressed(item["id"]):
                    continue
                score = _keyword_score(query, item["keywords"], item["english"], item["arabic"])
                if score >= min_relevance:
                    results.append(SearchResult(
                        corpus=CorpusType.DUA,
                        result_id=item["id"],
                        title=item["title"],
                        arabic_text=item["arabic"],
                        english_text=item["english"],
                        reference=item["canonical_ref"],
                        relevance_score=score,
                        provenance=Provenance(
                            source_key=item["source_key"],
                            canonical_ref=item["canonical_ref"],
                            authority_level=item["authority_level"],
                            license="Public Religious Waqf",
                        )
                    ))

        # Sort by relevance descending
        results.sort(key=lambda r: r.relevance_score, reverse=True)
        results = results[:max_results]

        corpora_counts = {
            "quran": sum(1 for r in results if r.corpus == CorpusType.QURAN),
            "hadith": sum(1 for r in results if r.corpus == CorpusType.HADITH),
            "dua": sum(1 for r in results if r.corpus == CorpusType.DUA),
        }

        return SearchResponse(
            query=query,
            total_results=len(results),
            results=results,
            corpora_searched=corpora,
            corpora_counts=corpora_counts,
        )


unified_search = UnifiedSearchProvider()
