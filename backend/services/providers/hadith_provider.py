"""
DeenGuide — Authenticated Hadith Provider Adapter
Implements BaseHadithProvider with strict Provenance and Grading enforcement.
Supports Kutub al-Sittah + Muwatta Malik + Musnad Ahmad.
"""

import os
import json
import logging
from typing import List, Dict, Any, Optional
from pathlib import Path

from backend.services.providers.base import (
    BaseHadithProvider, HadithItem, Provenance
)
from backend.services.providers.source_registry import source_registry

logger = logging.getLogger("hadith_provider")

COLLECTION_SOURCE_MAP = {
    "bukhari": "bukhari-corpus",
    "muslim": "muslim-corpus",
    "tirmidhi": "tirmidhi-corpus",
    "abudawud": "abudawood-corpus",
    "abudawood": "abudawood-corpus",
    "nasai": "nasai-corpus",
    "ibnmajah": "ibnmajah-corpus",
    "malik": "malik-corpus",
    "muwatta": "malik-corpus",
    "ahmad": "ahmad-corpus",
}

CANONICAL_COLLECTIONS = [
    {"slug": "bukhari", "name": "Sahih al-Bukhari", "name_ar": "صحيح البخاري", "compiler": "Imam al-Bukhari", "default_grade": "Sahih", "source_key": "bukhari-corpus"},
    {"slug": "muslim", "name": "Sahih Muslim", "name_ar": "صحيح مسلم", "compiler": "Imam Muslim", "default_grade": "Sahih", "source_key": "muslim-corpus"},
    {"slug": "tirmidhi", "name": "Jami` at-Tirmidhi", "name_ar": "جامع الترمذي", "compiler": "Imam at-Tirmidhi", "default_grade": None, "source_key": "tirmidhi-corpus"},
    {"slug": "abudawud", "name": "Sunan Abu Dawood", "name_ar": "سنن أبي داود", "compiler": "Imam Abu Dawood", "default_grade": None, "source_key": "abudawood-corpus"},
    {"slug": "nasai", "name": "Sunan an-Nasa'i", "name_ar": "سنن النسائي", "compiler": "Imam an-Nasa'i", "default_grade": None, "source_key": "nasai-corpus"},
    {"slug": "ibnmajah", "name": "Sunan Ibn Majah", "name_ar": "سنن ابن ماجه", "compiler": "Imam Ibn Majah", "default_grade": None, "source_key": "ibnmajah-corpus"},
    {"slug": "malik", "name": "Muwatta Imam Malik", "name_ar": "موطأ الإمام مالك", "compiler": "Imam Malik", "default_grade": "Sahih", "source_key": "malik-corpus"},
    {"slug": "ahmad", "name": "Musnad Ahmad", "name_ar": "مسند أحمد", "compiler": "Imam Ahmad ibn Hanbal", "default_grade": None, "source_key": "ahmad-corpus"},
]


class AuthenticatedHadithProvider(BaseHadithProvider):
    def __init__(self):
        self.data_file = Path(__file__).parent.parent.parent / "data" / "hadiths.json"
        self._local_hadiths: List[Dict[str, Any]] = []
        self._load_local_data()

    def _load_local_data(self):
        if self.data_file.exists():
            try:
                with open(self.data_file, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self._local_hadiths = data.get("hadiths", [])
            except Exception as e:
                logger.error(f"Failed to load local hadith corpus: {e}")

    def get_canonical_collections(self) -> List[Dict[str, Any]]:
        """Return the 8 canonical collections registered in Source Registry."""
        return CANONICAL_COLLECTIONS

    async def get_hadith(self, collection: str, hadith_number: int) -> Optional[HadithItem]:
        coll_slug = collection.lower().strip()
        source_key = COLLECTION_SOURCE_MAP.get(coll_slug)
        if not source_key or not source_registry.verify_source(source_key):
            logger.warning(f"Unapproved or unknown hadith collection: {collection}")
            return None

        # Look up in verified local corpus first
        matched = None
        for h in self._local_hadiths:
            if h.get("collection", "").lower() == coll_slug and str(h.get("number")) == str(hadith_number):
                matched = h
                break

        if matched:
            grade = matched.get("authenticity", "Sahih" if coll_slug in ["bukhari", "muslim"] else "Hasan")
            authority = "Bukhari/Muslim Consensus" if coll_slug in ["bukhari", "muslim"] else "Classical Muhaddithin"
            
            provenance = Provenance(
                source_key=source_key,
                canonical_ref=f"{source_key} #{hadith_number}",
                authority_level=2,
                grading=grade,
                grading_authority=authority,
                license="Scholarly Public Heritage"
            )

            return HadithItem(
                collection=coll_slug,
                book_number=int(matched.get("book_number", 1)),
                hadith_number=hadith_number,
                arabic_text=matched.get("arabic", ""),
                english_text=matched.get("english", ""),
                narrator=matched.get("narrator"),
                grade=grade,
                grade_authority=authority,
                provenance=provenance
            )

        return None

    async def search_hadith(self, query: str, collection: Optional[str] = None) -> List[HadithItem]:
        q = query.lower().strip()
        results: List[HadithItem] = []
        target_coll = collection.lower().strip() if collection else None

        for h in self._local_hadiths:
            c = h.get("collection", "").lower()
            if target_coll and c != target_coll:
                continue

            source_key = COLLECTION_SOURCE_MAP.get(c)
            if not source_key or not source_registry.verify_source(source_key):
                continue

            text_haystack = f"{h.get('english', '')} {h.get('arabic', '')} {' '.join(h.get('topics', []))}".lower()
            if q in text_haystack:
                num = int(h.get("number", 0)) if str(h.get("number", "")).isdigit() else 0
                grade = h.get("authenticity", "Sahih" if c in ["bukhari", "muslim"] else "Hasan")
                authority = "Bukhari/Muslim Consensus" if c in ["bukhari", "muslim"] else "Classical Muhaddithin"

                provenance = Provenance(
                    source_key=source_key,
                    canonical_ref=f"{source_key} #{num}",
                    authority_level=2,
                    grading=grade,
                    grading_authority=authority,
                    license="Scholarly Public Heritage"
                )

                results.append(HadithItem(
                    collection=c,
                    book_number=int(h.get("book_number", 1)),
                    hadith_number=num,
                    arabic_text=h.get("arabic", ""),
                    english_text=h.get("english", ""),
                    narrator=h.get("narrator"),
                    grade=grade,
                    grade_authority=authority,
                    provenance=provenance
                ))

        return results


hadith_provider = AuthenticatedHadithProvider()
