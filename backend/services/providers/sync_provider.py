"""
DeenGuide — User Accounts, Synced Bookmarks & Reading Progress Engine (Phase 10)

Core Principles:
1. "Authenticity first. Technology second."
   Bookmarked religious items must always link back to verified records in the Source Registry.
2. Provenance Preservation:
   Every bookmark preserves its source key, canonical reference, and authority level.
3. Offline-First Sync & Conflict Resolution:
   Timestamped mutations (Last-Write-Wins) enable seamless cross-device synchronization.
4. Habit & Reading Progress:
   Tracks reading position (Surah, Ayah, Juz) and streaks to foster consistent connection with revelation.
"""

from datetime import datetime, date, timezone
from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field
import uuid

from backend.services.providers.base import Provenance
from backend.services.providers.source_registry import source_registry
from backend.services.providers.search_provider import CorpusType


class UserSettings(BaseModel):
    calc_method: str = "karachi"
    juristic_method: str = "shafi"  # "shafi" (standard) or "hanafi"
    hijri_offset: int = 0
    country_code: Optional[str] = None
    quran_translation_id: int = 131  # Default Dr. Mustafa Khattab (The Clear Quran)
    theme: str = "system"


class UserProfile(BaseModel):
    user_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: str
    display_name: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    settings: UserSettings = Field(default_factory=UserSettings)


class Bookmark(BaseModel):
    bookmark_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    corpus: CorpusType  # "quran", "hadith", "dua"
    item_id: str  # e.g., "2:255" or "bukhari-1" or "dua-morning"
    title: str
    snippet: str
    provenance: Provenance
    tags: List[str] = Field(default_factory=list)
    note: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_deleted: bool = False


class ReadingProgress(BaseModel):
    user_id: str
    last_surah: int = Field(ge=1, le=114, default=1)
    last_ayah: int = Field(ge=1, default=1)
    last_juz: int = Field(ge=1, le=30, default=1)
    total_verses_read: int = 0
    daily_goal_verses: int = 20
    current_streak_days: int = 0
    last_read_date: Optional[date] = None
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class SyncMutation(BaseModel):
    entity_type: str  # "bookmark" or "progress" or "settings"
    entity_id: str
    action: str  # "create", "update", "delete"
    payload: Dict[str, Any]
    client_timestamp: datetime


class SyncBatchResponse(BaseModel):
    applied_count: int
    rejected_count: int
    reconciled_bookmarks: List[Bookmark]
    reconciled_progress: ReadingProgress
    server_time: datetime


class SyncService:
    """
    Manages user accounts, cross-device bookmarked collections with strict provenance,
    reading progress tracking, and conflict-resolved synchronization.
    """

    def __init__(self):
        # In-memory storage for high performance & provider isolation
        # In production this delegates to MongoDB / PostgreSQL
        self.users: Dict[str, UserProfile] = {}
        self.bookmarks: Dict[str, Dict[str, Bookmark]] = {}  # user_id -> {bookmark_id: Bookmark}
        self.progress: Dict[str, ReadingProgress] = {}  # user_id -> ReadingProgress

    # ── User Account Management ──────────────────────────────────────────────

    def create_user(self, email: str, display_name: str, settings: Optional[UserSettings] = None) -> UserProfile:
        user = UserProfile(
            email=email.strip().lower(),
            display_name=display_name.strip(),
            settings=settings or UserSettings()
        )
        self.users[user.user_id] = user
        self.bookmarks[user.user_id] = {}
        self.progress[user.user_id] = ReadingProgress(user_id=user.user_id)
        return user

    def get_user(self, user_id: str) -> Optional[UserProfile]:
        return self.users.get(user_id)

    def update_settings(self, user_id: str, new_settings: Dict[str, Any]) -> UserProfile:
        user = self.get_user(user_id)
        if not user:
            raise ValueError(f"User {user_id} not found.")

        updated_dict = user.settings.model_dump()
        updated_dict.update(new_settings)
        user.settings = UserSettings(**updated_dict)
        user.updated_at = datetime.now(timezone.utc)
        return user

    # ── Bookmark Management with Provenance Gate ─────────────────────────────

    def add_bookmark(
        self,
        user_id: str,
        corpus: CorpusType,
        item_id: str,
        title: str,
        snippet: str,
        provenance: Provenance,
        tags: Optional[List[str]] = None,
        note: Optional[str] = None
    ) -> Bookmark:
        """
        Add a bookmark for a Qur'an ayah, Hadith, or Dua.
        Enforces Golden Rule: Content must link back to an approved record in Source Registry.
        """
        if not source_registry.verify_source(provenance.source_key):
            raise ValueError(
                f"Cannot bookmark content with unverified source key: '{provenance.source_key}'. "
                f"All bookmarked items must pass the Source Registry authenticity gate."
            )

        user_bms = self.bookmarks.setdefault(user_id, {})
        
        # Deduplicate by user_id + corpus + item_id if already exists
        for bm in user_bms.values():
            if bm.corpus == corpus and bm.item_id == item_id and not bm.is_deleted:
                # Update existing bookmark
                bm.tags = tags or bm.tags
                bm.note = note or bm.note
                bm.updated_at = datetime.now(timezone.utc)
                return bm

        bookmark = Bookmark(
            user_id=user_id,
            corpus=corpus,
            item_id=item_id,
            title=title,
            snippet=snippet,
            provenance=provenance,
            tags=tags or [],
            note=note
        )
        user_bms[bookmark.bookmark_id] = bookmark
        return bookmark

    def get_bookmarks(
        self,
        user_id: str,
        corpus: Optional[CorpusType] = None,
        tag: Optional[str] = None
    ) -> List[Bookmark]:
        user_bms = self.bookmarks.get(user_id, {})
        active = [bm for bm in user_bms.values() if not bm.is_deleted]

        if corpus:
            active = [bm for bm in active if bm.corpus == corpus]
        if tag:
            active = [bm for bm in active if tag.lower() in [t.lower() for t in bm.tags]]

        return sorted(active, key=lambda b: b.created_at, reverse=True)

    def delete_bookmark(self, user_id: str, bookmark_id: str) -> bool:
        user_bms = self.bookmarks.get(user_id, {})
        if bookmark_id in user_bms:
            user_bms[bookmark_id].is_deleted = True
            user_bms[bookmark_id].updated_at = datetime.now(timezone.utc)
            return True
        return False

    # ── Reading Progress & Streaks ───────────────────────────────────────────

    def update_reading_position(
        self,
        user_id: str,
        surah: int,
        ayah: int,
        juz: int,
        verses_read_increment: int = 1,
        read_date: Optional[date] = None
    ) -> ReadingProgress:
        prog = self.progress.setdefault(user_id, ReadingProgress(user_id=user_id))
        today = read_date or date.today()

        prog.last_surah = surah
        prog.last_ayah = ayah
        prog.last_juz = juz
        prog.total_verses_read += verses_read_increment

        # Calculate Reading Streaks
        if prog.last_read_date is None:
            prog.current_streak_days = 1
        elif prog.last_read_date == today:
            # Same day reading: streak already counted
            pass
        elif (today - prog.last_read_date).days == 1:
            # Consecutive day: increment streak
            prog.current_streak_days += 1
        else:
            # Missed at least one full day: reset streak to 1
            prog.current_streak_days = 1

        prog.last_read_date = today
        prog.updated_at = datetime.now(timezone.utc)
        return prog

    def get_progress(self, user_id: str) -> ReadingProgress:
        return self.progress.setdefault(user_id, ReadingProgress(user_id=user_id))

    # ── Offline Sync & Conflict Resolution (Last-Write-Wins) ─────────────────

    def sync_batch(self, user_id: str, mutations: List[SyncMutation]) -> SyncBatchResponse:
        """
        Reconcile client offline mutations against server state using Last-Write-Wins (LWW).
        """
        applied = 0
        rejected = 0

        user_bms = self.bookmarks.setdefault(user_id, {})
        user_prog = self.progress.setdefault(user_id, ReadingProgress(user_id=user_id))

        for mut in mutations:
            if mut.entity_type == "bookmark":
                bm_id = mut.entity_id
                client_ts = mut.client_timestamp

                existing = user_bms.get(bm_id)
                # Apply if new or if client mutation is newer than server record
                if not existing or client_ts >= existing.updated_at:
                    if mut.action == "delete":
                        if existing:
                            existing.is_deleted = True
                            existing.updated_at = client_ts
                        applied += 1
                    else:
                        payload = mut.payload
                        # Enforce source registry validation on synced bookmarks
                        prov_dict = payload.get("provenance", {})
                        s_key = prov_dict.get("source_key", "")
                        if not source_registry.verify_source(s_key):
                            rejected += 1
                            continue

                        user_bms[bm_id] = Bookmark(
                            bookmark_id=bm_id,
                            user_id=user_id,
                            corpus=CorpusType(payload.get("corpus", "quran")),
                            item_id=payload.get("item_id", ""),
                            title=payload.get("title", ""),
                            snippet=payload.get("snippet", ""),
                            provenance=Provenance(**prov_dict),
                            tags=payload.get("tags", []),
                            note=payload.get("note"),
                            created_at=datetime.fromisoformat(payload.get("created_at", client_ts.isoformat())),
                            updated_at=client_ts,
                            is_deleted=payload.get("is_deleted", False)
                        )
                        applied += 1
                else:
                    # Conflict: server version is newer, discard client mutation
                    rejected += 1

            elif mut.entity_type == "progress":
                payload = mut.payload
                client_ts = mut.client_timestamp
                if client_ts >= user_prog.updated_at:
                    user_prog.last_surah = payload.get("last_surah", user_prog.last_surah)
                    user_prog.last_ayah = payload.get("last_ayah", user_prog.last_ayah)
                    user_prog.last_juz = payload.get("last_juz", user_prog.last_juz)
                    user_prog.total_verses_read = payload.get("total_verses_read", user_prog.total_verses_read)
                    user_prog.current_streak_days = payload.get("current_streak_days", user_prog.current_streak_days)
                    if "last_read_date" in payload and payload["last_read_date"]:
                        user_prog.last_read_date = date.fromisoformat(payload["last_read_date"])
                    user_prog.updated_at = client_ts
                    applied += 1
                else:
                    rejected += 1

        active_bookmarks = [b for b in user_bms.values() if not b.is_deleted]

        return SyncBatchResponse(
            applied_count=applied,
            rejected_count=rejected,
            reconciled_bookmarks=sorted(active_bookmarks, key=lambda b: b.created_at, reverse=True),
            reconciled_progress=user_prog,
            server_time=datetime.now(timezone.utc)
        )


sync_service = SyncService()
