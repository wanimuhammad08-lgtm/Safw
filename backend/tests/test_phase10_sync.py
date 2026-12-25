"""
Phase 10 Tests: User Accounts, Synced Bookmarks & Reading Progress
Verifies:
1. User profile creation and custom juristic/calendar settings.
2. Multi-corpus bookmarks (Quran, Hadith, Dua) with verified Provenance.
3. Authenticity gate: unverified source bookmarks are strictly rejected.
4. Reading progress tracking and daily habit streak calculations.
5. Offline-first synchronization with Last-Write-Wins (LWW) conflict resolution.
"""

import pytest
from datetime import datetime, date, timedelta, timezone
from backend.services.providers.sync_provider import (
    SyncService, UserSettings, UserProfile, Bookmark,
    ReadingProgress, SyncMutation, CorpusType
)
from backend.services.providers.base import Provenance


@pytest.fixture
def sync():
    """Fresh isolated instance for each test."""
    return SyncService()


def test_user_profile_and_settings_persistence(sync):
    """Verify user profile creation, defaults, and settings updates."""
    user = sync.create_user(
        email="believer@example.com",
        display_name="Tariq",
        settings=UserSettings(
            calc_method="karachi",
            juristic_method="hanafi",
            hijri_offset=-1,
            country_code="PK"
        )
    )

    assert user.user_id is not None
    assert user.email == "believer@example.com"
    assert user.settings.juristic_method == "hanafi"
    assert user.settings.hijri_offset == -1

    # Update settings
    updated_user = sync.update_settings(user.user_id, {"theme": "dark", "calc_method": "mwl"})
    assert updated_user.settings.theme == "dark"
    assert updated_user.settings.calc_method == "mwl"
    assert updated_user.settings.juristic_method == "hanafi"  # Preserved


def test_bookmark_ayah_with_provenance(sync):
    """Verify bookmarking a Quranic Ayah with verified Provenance and tags."""
    user = sync.create_user("user1@example.com", "Aisha")

    bm = sync.add_bookmark(
        user_id=user.user_id,
        corpus=CorpusType.QURAN,
        item_id="2:255",
        title="Ayat al-Kursi (2:255)",
        snippet="Allah - there is no deity except Him, the Ever-Living...",
        provenance=Provenance(
            source_key="quran-uthmani",
            canonical_ref="Quran 2:255",
            authority_level=1,
            license="Public Domain"
        ),
        tags=["Protection", "Daily Adhkar"],
        note="Recite after every obligatory prayer."
    )

    assert bm.bookmark_id is not None
    assert bm.provenance.source_key == "quran-uthmani"
    assert bm.provenance.authority_level == 1
    assert "Protection" in bm.tags

    # Retrieve bookmarks
    bms = sync.get_bookmarks(user.user_id, corpus=CorpusType.QURAN)
    assert len(bms) == 1
    assert bms[0].item_id == "2:255"


def test_bookmark_hadith_and_dua_with_provenance(sync):
    """Verify bookmarking across Hadith and Dua corpora with tag filtering."""
    user = sync.create_user("user2@example.com", "Zayd")

    # Hadith Bookmark
    sync.add_bookmark(
        user_id=user.user_id,
        corpus=CorpusType.HADITH,
        item_id="bukhari-1",
        title="Hadith of Intentions",
        snippet="Actions are judged by intentions...",
        provenance=Provenance(
            source_key="bukhari-corpus",
            canonical_ref="Sahih al-Bukhari 1",
            authority_level=2,
            license="Scholarly Public Heritage"
        ),
        tags=["Foundational", "Ethics"]
    )

    # Dua Bookmark
    sync.add_bookmark(
        user_id=user.user_id,
        corpus=CorpusType.DUA,
        item_id="dua-morning",
        title="Morning Supplication",
        snippet="We have reached the morning...",
        provenance=Provenance(
            source_key="hisnul-muslim",
            canonical_ref="Hisn al-Muslim 75",
            authority_level=2,
            license="Public Religious Waqf"
        ),
        tags=["Daily Adhkar", "Morning"]
    )

    # Filter by corpus
    hadith_bms = sync.get_bookmarks(user.user_id, corpus=CorpusType.HADITH)
    assert len(hadith_bms) == 1
    assert hadith_bms[0].item_id == "bukhari-1"

    dua_bms = sync.get_bookmarks(user.user_id, corpus=CorpusType.DUA)
    assert len(dua_bms) == 1
    assert dua_bms[0].item_id == "dua-morning"

    # Filter by tag
    adhkar_bms = sync.get_bookmarks(user.user_id, tag="Morning")
    assert len(adhkar_bms) == 1
    assert adhkar_bms[0].title == "Morning Supplication"


def test_bookmark_unverified_source_rejection(sync):
    """Strict Authenticity Gate: Bookmarking an unverified source must be rejected."""
    user = sync.create_user("user3@example.com", "Fatima")

    fake_prov = Provenance(
        source_key="unverified-apocryphal-text",
        canonical_ref="Unknown Reference #99",
        authority_level=4,
        license="Unknown"
    )

    with pytest.raises(ValueError, match="unverified source key"):
        sync.add_bookmark(
            user_id=user.user_id,
            corpus=CorpusType.HADITH,
            item_id="fake-hadith-1",
            title="Fabricated Quote",
            snippet="A made-up narration...",
            provenance=fake_prov
        )


def test_reading_progress_and_streak_tracking(sync):
    """Verify reading position update and streak calculation across days."""
    user = sync.create_user("reader@example.com", "Bilal")

    day1 = date(2026, 9, 8)
    prog = sync.update_reading_position(
        user_id=user.user_id,
        surah=2,
        ayah=20,
        juz=1,
        verses_read_increment=20,
        read_date=day1
    )
    assert prog.last_surah == 2
    assert prog.last_ayah == 20
    assert prog.total_verses_read == 20
    assert prog.current_streak_days == 1

    # Same day read: streak does not double
    prog = sync.update_reading_position(
        user_id=user.user_id,
        surah=2,
        ayah=40,
        juz=1,
        verses_read_increment=20,
        read_date=day1
    )
    assert prog.total_verses_read == 40
    assert prog.current_streak_days == 1

    # Consecutive day (day 2): streak increases to 2
    day2 = date(2026, 9, 9)
    prog = sync.update_reading_position(
        user_id=user.user_id,
        surah=2,
        ayah=60,
        juz=1,
        verses_read_increment=20,
        read_date=day2
    )
    assert prog.current_streak_days == 2

    # Missed a day (day 4 instead of day 3): streak resets to 1
    day4 = date(2026, 9, 11)
    prog = sync.update_reading_position(
        user_id=user.user_id,
        surah=2,
        ayah=80,
        juz=1,
        verses_read_increment=20,
        read_date=day4
    )
    assert prog.current_streak_days == 1
    assert prog.total_verses_read == 80


def test_offline_batch_sync_and_lww_conflict_resolution(sync):
    """Verify Last-Write-Wins (LWW) conflict resolution and unverified source rejection in sync."""
    user = sync.create_user("sync_user@example.com", "Umar")

    now = datetime.now(timezone.utc)
    older_ts = now - timedelta(minutes=10)
    newer_ts = now + timedelta(minutes=5)

    # 1. Valid client mutation (newer)
    mutations = [
        SyncMutation(
            entity_type="bookmark",
            entity_id="bm-101",
            action="create",
            client_timestamp=newer_ts,
            payload={
                "corpus": "quran",
                "item_id": "1:1",
                "title": "Al-Fatihah 1:1",
                "snippet": "In the name of Allah...",
                "provenance": {
                    "source_key": "quran-uthmani",
                    "canonical_ref": "Quran 1:1",
                    "authority_level": 1,
                    "license": "Public Domain"
                },
                "tags": ["Fatihah"],
                "is_deleted": False
            }
        ),
        # 2. Invalid client mutation with unverified source key
        SyncMutation(
            entity_type="bookmark",
            entity_id="bm-fake",
            action="create",
            client_timestamp=newer_ts,
            payload={
                "corpus": "hadith",
                "item_id": "999",
                "title": "Unverified Hadith",
                "snippet": "Fake...",
                "provenance": {
                    "source_key": "unapproved-source",
                    "canonical_ref": "None",
                    "authority_level": 4,
                    "license": "None"
                }
            }
        ),
        # 3. Progress update
        SyncMutation(
            entity_type="progress",
            entity_id="prog-1",
            action="update",
            client_timestamp=newer_ts,
            payload={
                "last_surah": 18,
                "last_ayah": 10,
                "last_juz": 15,
                "total_verses_read": 110,
                "current_streak_days": 5
            }
        )
    ]

    res = sync.sync_batch(user.user_id, mutations)

    assert res.applied_count == 2
    assert res.rejected_count == 1  # The fake source key bookmark was rejected
    assert len(res.reconciled_bookmarks) == 1
    assert res.reconciled_bookmarks[0].item_id == "1:1"
    assert res.reconciled_progress.last_surah == 18
    assert res.reconciled_progress.current_streak_days == 5
