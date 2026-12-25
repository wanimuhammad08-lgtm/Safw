"""
DeenGuide — Source Registry Service
Enforces Golden Rule: Content → Source → Reference → Classification → Version → Date checked
"""

import logging
from typing import Dict, Any, Optional
from backend.services.providers.base import BaseSourceRegistry

logger = logging.getLogger("source_registry")

APPROVED_SOURCES: Dict[str, Dict[str, Any]] = {
    "quran-uthmani": {
        "name": "The Noble Qur'an (Uthmani Text)",
        "type": "quran_corpus",
        "publisher": "King Fahd Complex for the Printing of the Holy Quran",
        "license": "Public Domain",
        "authority_level": 1,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    },
    "quran-foundation": {
        "name": "Quran Foundation API v4",
        "type": "api_provider",
        "publisher": "Quran.com Foundation",
        "license": "Developer Agreement",
        "authority_level": 3,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    },
    "bukhari-corpus": {
        "name": "Sahih al-Bukhari",
        "type": "hadith_collection",
        "publisher": "Imam Muhammad ibn Ismail al-Bukhari (Darussalam edition)",
        "license": "Scholarly Public Heritage",
        "authority_level": 2,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    },
    "muslim-corpus": {
        "name": "Sahih Muslim",
        "type": "hadith_collection",
        "publisher": "Imam Muslim ibn al-Hajjaj (Darussalam edition)",
        "license": "Scholarly Public Heritage",
        "authority_level": 2,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    },
    "tirmidhi-corpus": {
        "name": "Jami` at-Tirmidhi",
        "type": "hadith_collection",
        "publisher": "Imam Muhammad ibn Isa at-Tirmidhi (Darussalam edition)",
        "license": "Scholarly Public Heritage",
        "authority_level": 2,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    },
    "abudawood-corpus": {
        "name": "Sunan Abu Dawood",
        "type": "hadith_collection",
        "publisher": "Imam Abu Dawood Sulayman ibn al-Ash'ath (Darussalam edition)",
        "license": "Scholarly Public Heritage",
        "authority_level": 2,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    },
    "nasai-corpus": {
        "name": "Sunan an-Nasa'i (Al-Mujtaba)",
        "type": "hadith_collection",
        "publisher": "Imam Ahmad ibn Shu'ayb an-Nasa'i (Darussalam edition)",
        "license": "Scholarly Public Heritage",
        "authority_level": 2,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    },
    "ibnmajah-corpus": {
        "name": "Sunan Ibn Majah",
        "type": "hadith_collection",
        "publisher": "Imam Muhammad ibn Yazid Ibn Majah (Darussalam edition)",
        "license": "Scholarly Public Heritage",
        "authority_level": 2,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    },
    "malik-corpus": {
        "name": "Muwatta Imam Malik",
        "type": "hadith_collection",
        "publisher": "Imam Malik ibn Anas (Yahya al-Laythi recension)",
        "license": "Scholarly Public Heritage",
        "authority_level": 2,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    },
    "ahmad-corpus": {
        "name": "Musnad Ahmad",
        "type": "hadith_collection",
        "publisher": "Imam Ahmad ibn Hanbal (Al-Resalah edition)",
        "license": "Scholarly Public Heritage",
        "authority_level": 2,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    },
    "kalimat-api": {
        "name": "Kalimat Hadith API",
        "type": "api_provider",
        "publisher": "Kalimat Research & Development",
        "license": "API Service Agreement",
        "authority_level": 3,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    },
    "sunnah-api": {
        "name": "Sunnah.com API",
        "type": "api_provider",
        "publisher": "Sunnah.com Foundation",
        "license": "API Key Agreement",
        "authority_level": 3,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    },
    "hisnul-muslim": {
        "name": "Hisn al-Muslim (Fortress of the Muslim)",
        "type": "dua_compilation",
        "publisher": "Sheikh Sa'id bin Ali bin Wahf al-Qahtani",
        "license": "Public Religious Waqf",
        "authority_level": 2,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    },
    "hadeethenc": {
        "name": "Encyclopedia of Translated Prophetic Hadiths",
        "type": "hadith_translation",
        "publisher": "HadeethEnc Scholarly Committee",
        "license": "CC BY-NC-SA 4.0",
        "authority_level": 3,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    },
    "zakat-fiqh-consensus": {
        "name": "Classical Fiqh Consensus on Zakat & Nisab",
        "type": "jurisprudence_standard",
        "publisher": "Four Madhhabs Scholarly Consensus (Fiqh Council)",
        "license": "Scholarly Public Heritage",
        "authority_level": 2,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    },
    "classical-measures": {
        "name": "Classical Islamic Weights & Measures Standard",
        "type": "unit_conversion_standard",
        "publisher": "Prophetic Sunnah & Classical Metrology",
        "license": "Scholarly Public Heritage",
        "authority_level": 2,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    },
    "fiqh-four-madhhabs": {
        "name": "Classical Comparative Fiqh across Four Madhhabs",
        "type": "comparative_jurisprudence",
        "publisher": "Classical Authorities (Al-Hidayah, Al-Mudawwanah, Al-Majmu', Al-Mughni)",
        "license": "Scholarly Public Heritage",
        "authority_level": 2,
        "allowed_for_ai": True,
        "allowed_for_display": True,
        "allowed_for_redistribution": True,
    }
}


class SourceRegistryService(BaseSourceRegistry):
    def __init__(self, db_client=None):
        self.db = db_client

    def verify_source(self, source_key: str) -> bool:
        """Returns True only if the source exists in the approved registry."""
        return source_key in APPROVED_SOURCES

    def get_source_metadata(self, source_key: str) -> Optional[Dict[str, Any]]:
        """Returns full metadata for the source key."""
        return APPROVED_SOURCES.get(source_key)

    def validate_content_provenance(self, content_type: str, source_key: str, canonical_ref: str) -> Dict[str, Any]:
        """Validates that a piece of religious content has verifiable provenance."""
        if not self.verify_source(source_key):
            logger.warning(f"Unverified religious content flagged: {content_type} from {source_key}")
            return {
                "valid": False,
                "reason": f"Source '{source_key}' is not in the approved Source Registry."
            }
        
        meta = self.get_source_metadata(source_key)
        return {
            "valid": True,
            "source_name": meta["name"],
            "authority_level": meta["authority_level"],
            "license": meta["license"],
            "canonical_ref": canonical_ref
        }


source_registry = SourceRegistryService()
