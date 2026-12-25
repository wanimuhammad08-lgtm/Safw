"""
DeenGuide — Quran Foundation Provider Adapter
Handles secure server-side OAuth2 token negotiation, caching, and verse/surah retrieval.
"""

import os
import time
import httpx
import logging
from typing import List, Dict, Any, Optional
from backend.services.providers.base import (
    BaseQuranProvider, ChapterInfo, VerseData, Provenance
)
from backend.services.providers.source_registry import source_registry

logger = logging.getLogger("quran_foundation_provider")

QURAN_FOUNDATION_BASE = "https://api.quran.com/api/v4"


class QuranFoundationProvider(BaseQuranProvider):
    def __init__(self):
        self.client_id = os.getenv("QURAN_FOUNDATION_CLIENT_ID", "")
        self.client_secret = os.getenv("QURAN_FOUNDATION_CLIENT_SECRET", "")
        self._access_token: Optional[str] = None
        self._token_expires_at: float = 0.0
        self._chapters_cache: List[ChapterInfo] = []

    async def _ensure_token(self) -> Optional[str]:
        """Obtain or refresh OAuth2 client credentials token."""
        if not self.client_id or not self.client_secret:
            # Fall back to public requests if credentials not yet configured
            return None

        if self._access_token and time.time() < self._token_expires_at - 60:
            return self._access_token

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                # OAuth2 token exchange with Quran Foundation
                res = await client.post(
                    f"{QURAN_FOUNDATION_BASE}/oauth2/token",
                    data={
                        "grant_type": "client_credentials",
                        "client_id": self.client_id,
                        "client_secret": self.client_secret
                    }
                )
                if res.status_code == 200:
                    data = res.json()
                    self._access_token = data.get("access_token")
                    expires_in = data.get("expires_in", 3600)
                    self._token_expires_at = time.time() + expires_in
                    logger.info("Successfully acquired Quran Foundation OAuth token.")
                    return self._access_token
        except Exception as e:
            logger.warning(f"Could not refresh Quran Foundation OAuth token ({e}), falling back to public endpoints.")
        return None

    def _headers(self, token: Optional[str]) -> Dict[str, str]:
        headers = {"Accept": "application/json"}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        elif self.client_id:
            headers["x-client-id"] = self.client_id
        return headers

    async def get_chapters(self) -> List[ChapterInfo]:
        if self._chapters_cache:
            return self._chapters_cache

        token = await self._ensure_token()
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                res = await client.get(
                    f"{QURAN_FOUNDATION_BASE}/chapters",
                    headers=self._headers(token)
                )
                if res.status_code == 200:
                    data = res.json()
                    results = []
                    for ch in data.get("chapters", []):
                        results.append(ChapterInfo(
                            id=ch["id"],
                            name_arabic=ch.get("name_arabic", ""),
                            name_simple=ch.get("name_simple", ""),
                            name_english=ch.get("translated_name", {}).get("name", ""),
                            revelation_place=ch.get("revelation_place", "makkah"),
                            revelation_order=ch.get("revelation_order", 0),
                            verses_count=ch.get("verses_count", 0)
                        ))
                    self._chapters_cache = results
                    return results
        except Exception as e:
            logger.error(f"Error fetching chapters from Quran Foundation: {e}")
        return []

    async def get_verse(self, chapter_id: int, verse_id: int, translation_id: int = 131) -> VerseData:
        verse_key = f"{chapter_id}:{verse_id}"
        token = await self._ensure_token()

        uthmani = ""
        trans = ""
        audio = ""

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.get(
                    f"{QURAN_FOUNDATION_BASE}/verses/by_key/{verse_key}?words=false&translations={translation_id}&fields=text_uthmani&audio=1",
                    headers=self._headers(token)
                )
                if res.status_code == 200:
                    data = res.json().get("verse", {})
                    uthmani = data.get("text_uthmani", "")
                    translations = data.get("translations", [])
                    if translations:
                        trans = translations[0].get("text", "")
                    audio = data.get("audio", {}).get("url", "")
        except Exception as e:
            logger.error(f"Error fetching verse {verse_key}: {e}")

        # Provenance enforcement: Scripture is Tier 1
        meta = source_registry.get_source_metadata("quran-uthmani")
        provenance = Provenance(
            source_key="quran-uthmani",
            canonical_ref=verse_key,
            authority_level=1,
            license=meta.get("license", "Public Domain") if meta else "Public Domain"
        )

        return VerseData(
            id=verse_id,
            verse_key=verse_key,
            text_uthmani=uthmani,
            translation_text=trans,
            audio_url=audio,
            provenance=provenance
        )

    async def search(self, query: str, language: str = "en") -> List[Dict[str, Any]]:
        token = await self._ensure_token()
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.get(
                    f"{QURAN_FOUNDATION_BASE}/search?q={query}&language={language}",
                    headers=self._headers(token)
                )
                if res.status_code == 200:
                    data = res.json()
                    return data.get("search", {}).get("results", [])
        except Exception as e:
            logger.error(f"Error executing Quran search for '{query}': {e}")
        return []


quran_provider = QuranFoundationProvider()
