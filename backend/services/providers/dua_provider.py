"""
DeenGuide — Authenticated Dua Provider Adapter
Implements BaseDuaProvider with strict Hisnul Muslim Provenance and Hadith grading.
"""

import time
import logging
from typing import List, Dict, Any, Optional

from backend.services.providers.base import (
    BaseDuaProvider, DuaItem, Provenance
)
from backend.services.providers.source_registry import source_registry
from backend.services.dua_service import dua_service

logger = logging.getLogger("dua_provider")


class AuthenticatedDuaProvider(BaseDuaProvider):
    def __init__(self):
        self.service = dua_service

    def get_categories(self) -> List[Dict[str, Any]]:
        """Return all authenticated Dua categories."""
        return self.service.get_categories()

    async def get_duas_by_category(self, category: str) -> List[DuaItem]:
        """Fetch authenticated duas by category with Golden Rule provenance."""
        if not source_registry.verify_source("hisnul-muslim"):
            logger.error("hisnul-muslim source is not verified in Source Registry")
            return []

        cat_data = self.service.categories.get(category)
        if not cat_data:
            return []

        items: List[DuaItem] = []
        meta = source_registry.get_source_metadata("hisnul-muslim")
        license_str = meta.get("license", "Public Religious Waqf") if meta else "Public Religious Waqf"

        for topic in cat_data.get("topics", []):
            for dua in topic.get("duas", []):
                grading = dua["grade"]
                dua_id = str(dua.get("id"))
                
                provenance = Provenance(
                    source_key="hisnul-muslim",
                    canonical_ref=f"Hisn al-Muslim {dua_id} — {dua['reference']}",
                    authority_level=2,
                    grading=grading,
                    grading_authority=dua["grade_authority"],
                    license=license_str
                )

                # Ensure numeric ID for DuaItem schema
                numeric_id = int(''.join(filter(str.isdigit, str(dua_id))) or "1")

                items.append(DuaItem(
                    id=numeric_id,
                    title=topic.get("title", ""),
                    category=category,
                    arabic=dua.get("arabic", ""),
                    transliteration=dua.get("transliteration", ""),
                    translation=dua.get("translation", ""),
                    reference=dua.get("reference", ""),
                    hadith_source=dua.get("reference", ""),
                    audio_url=dua.get("audio"),
                    provenance=provenance
                ))

        return items

    async def get_daily_dua(self, date_seed: Optional[int] = None) -> DuaItem:
        """Get deterministic daily rotating dua without repetition."""
        if not self.service.duas:
            raise RuntimeError("Dua corpus empty")

        all_duas = list(self.service.duas.values())
        seed = date_seed if date_seed is not None else int(time.strftime("%Y%m%d"))
        index = seed % len(all_duas)
        dua = all_duas[index]

        topic = self.service.topics.get(dua.get("topic_id"))
        topic_title = topic["title"] if topic else "Daily Supplication"

        meta = source_registry.get_source_metadata("hisnul-muslim")
        license_str = meta.get("license", "Public Religious Waqf") if meta else "Public Religious Waqf"

        provenance = Provenance(
            source_key="hisnul-muslim",
            canonical_ref=f"Hisn al-Muslim {dua['id']} — {dua['reference']}",
            authority_level=2,
            grading=dua["grade"],
            grading_authority=dua["grade_authority"],
            license=license_str
        )

        numeric_id = int(''.join(filter(str.isdigit, str(dua.get("id")))) or "1")

        return DuaItem(
            id=numeric_id,
            title=topic_title,
            category=dua.get("category_id", "daily"),
            arabic=dua.get("arabic", ""),
            transliteration=dua.get("transliteration", ""),
            translation=dua.get("translation", ""),
            reference=dua.get("reference", ""),
            hadith_source=dua.get("reference", ""),
            audio_url=dua.get("audio"),
            provenance=provenance
        )


dua_provider = AuthenticatedDuaProvider()
