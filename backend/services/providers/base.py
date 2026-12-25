"""
DeenGuide — Abstract Provider Specifications
Core principle: Authenticity first. Technology second.
"""

from abc import ABC, abstractmethod
from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field
from datetime import datetime, timezone


class Provenance(BaseModel):
    source_key: str
    canonical_ref: str
    authority_level: int
    grading: Optional[str] = None
    grading_authority: Optional[str] = None
    license: str
    verified_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ChapterInfo(BaseModel):
    id: int
    name_arabic: str
    name_simple: str
    name_english: str
    revelation_place: str
    revelation_order: int
    verses_count: int


class VerseData(BaseModel):
    id: int
    verse_key: str
    text_uthmani: str
    translation_text: Optional[str] = None
    tafsir_text: Optional[str] = None
    audio_url: Optional[str] = None
    provenance: Provenance


class HadithItem(BaseModel):
    collection: str
    book_number: int
    hadith_number: int
    arabic_text: str
    english_text: str
    narrator: Optional[str] = None
    grade: str
    grade_authority: str
    provenance: Provenance


class DuaItem(BaseModel):
    id: int
    title: str
    category: str
    arabic: str
    transliteration: str
    translation: str
    reference: str
    hadith_source: Optional[str] = None
    audio_url: Optional[str] = None
    provenance: Provenance


class BaseQuranProvider(ABC):
    @abstractmethod
    async def get_chapters(self) -> List[ChapterInfo]:
        """Fetch canonical list of 114 surahs."""
        pass

    @abstractmethod
    async def get_verse(self, chapter_id: int, verse_id: int, translation_id: int = 131) -> VerseData:
        """Fetch verse with full provenance."""
        pass

    @abstractmethod
    async def search(self, query: str, language: str = "en") -> List[Dict[str, Any]]:
        """Search Qur'an with keyword/phrase."""
        pass


class BaseHadithProvider(ABC):
    @abstractmethod
    async def get_hadith(self, collection: str, hadith_number: int) -> Optional[HadithItem]:
        """Fetch authenticated Hadith with explicit grading."""
        pass

    @abstractmethod
    async def search_hadith(self, query: str, collection: Optional[str] = None) -> List[HadithItem]:
        """Search Hadith collection."""
        pass


class BaseDuaProvider(ABC):
    @abstractmethod
    async def get_duas_by_category(self, category: str) -> List[DuaItem]:
        """Fetch authenticated duas by category."""
        pass

    @abstractmethod
    async def get_daily_dua(self, date_seed: Optional[int] = None) -> DuaItem:
        """Get daily rotating dua without repetition."""
        pass


class BaseSourceRegistry(ABC):
    @abstractmethod
    def verify_source(self, source_key: str) -> bool:
        """Check if source is approved in registry."""
        pass

    @abstractmethod
    def get_source_metadata(self, source_key: str) -> Optional[Dict[str, Any]]:
        """Retrieve authoritative metadata and license for a source."""
        pass
