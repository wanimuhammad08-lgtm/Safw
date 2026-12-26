"""Verse validation and owner-scoped Quran notes. Uses the shared Mongo lifecycle."""
from datetime import datetime, timezone
import logging
from typing import Optional
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field
from pymongo.errors import DuplicateKeyError, PyMongoError

from services import qa_history
from services.supabase_storage import PrivateStore

router = APIRouter(prefix="/quran")
# Quran Foundation Content v4 /chapters, ordered by chapter ID. 114 chapters, 6236 verses.
VERSE_COUNTS = (
    7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110,
    98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88,
    75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24,
    13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42,
    29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3,
    9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
)


def verse_key(surah: int, ayah: int) -> str:
    if not 1 <= surah <= len(VERSE_COUNTS) or not 1 <= ayah <= VERSE_COUNTS[surah-1]:
        raise HTTPException(422, "Invalid surah or verse number")
    return f"{surah}:{ayah}"


def notes():
    return qa_history.collection.database.verse_notes


@router.on_event("startup")
async def prepare_notes():
    if qa_history.collection is not None:
        try:
            await notes().create_index([("owner", 1), ("key", 1)], unique=True)
        except PyMongoError:
            logging.warning("Could not prepare Quran note index")


class Note(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    text: str = Field(min_length=1, max_length=10000)
    revision: Optional[str] = Field(default=None, pattern="^[a-f0-9]{32}$")


class Revision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: str = Field(pattern="^[a-f0-9]{32}$")


class ReadingPlace(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    surah: int
    ayah: int


@router.get("/reading-places")
async def reading_places(response: Response, owner=Depends(qa_history.require_owner)):
    response.headers["Cache-Control"] = "private, no-store"
    if isinstance(owner, PrivateStore):
        slots = {r["ref"]: r["payload"]["key"] for r in await owner.query("place")}
        return {"places": [slots.get(str(i)) for i in range(1, 4)]}
    try:
        row = await notes().database.reading_places.find_one({"_id": owner}, {"_id": 0})
        return {"places": [(row or {}).get(str(i)) for i in range(1, 4)]}
    except PyMongoError:
        raise unavailable() from None


@router.put("/reading-places/{slot}")
async def set_place(slot: int, response: Response, payload: Optional[ReadingPlace] = None,
                    owner=Depends(qa_history.require_owner)):
    response.headers["Cache-Control"] = "private, no-store"
    if slot not in (1, 2, 3):
        raise HTTPException(422, "Choose a reading bookmark from 1 to 3")
    key = verse_key(payload.surah, payload.ayah) if payload else None
    if isinstance(owner, PrivateStore):
        await owner.query("place", "POST", row={"ref": str(slot), "payload": {"key": key}}, merge=True)
        return {"key": key}
    try:
        # Update only this slot, so changes to other places survive across tabs.
        await notes().database.reading_places.update_one(
            {"_id": owner}, {"$set": {str(slot): key}}, upsert=True
        )
        return {"key": key}
    except PyMongoError:
        raise unavailable() from None


def conflict():
    return HTTPException(409, "This note changed elsewhere. Reload it before saving.")


def unavailable():
    return HTTPException(503, "Notes are temporarily unavailable")


@router.get("/notes")
async def list_notes(response: Response, owner=Depends(qa_history.require_owner)):
    response.headers["Cache-Control"] = "private, no-store"
    if isinstance(owner, PrivateStore):
        return await owner.list_notes()
    try:
        cursor = notes().find({"owner": owner}, {"_id": 0, "owner": 0}).sort("updated", -1)
        return {"items": await cursor.to_list(length=sum(VERSE_COUNTS))}
    except PyMongoError:
        raise unavailable() from None


@router.put("/notes/{surah}/{ayah}")
async def put_note(payload: Note, response: Response, key: str = Depends(verse_key),
                   owner=Depends(qa_history.require_owner)):
    response.headers["Cache-Control"] = "private, no-store"
    # A deterministic primary key also prevents duplicate creations before startup indexing.
    identity = {"_id": f"{owner}/{key}", "owner": owner, "key": key}
    fields = {"text": payload.text, "revision": uuid4().hex, "updated": datetime.now(timezone.utc)}
    if isinstance(owner, PrivateStore):
        item = {"key": key, **fields, "updated": fields["updated"].isoformat()}
        row = {"payload": item, "revision": fields["revision"]}
        if payload.revision is None:
            await owner.query("note", "POST", row={"ref": key, **row})
        elif not await owner.query("note", "PATCH", row=row, filters={
            "ref": "eq." + key, "revision": "eq." + payload.revision,
        }):
            raise conflict()
        return item
    try:
        if payload.revision is None:
            await notes().insert_one({**identity, **fields})
        else:
            result = await notes().update_one(
                {**identity, "revision": payload.revision}, {"$set": fields}
            )
            if not result.matched_count:
                raise conflict()
    except DuplicateKeyError:
        raise conflict() from None
    except PyMongoError:
        raise unavailable() from None
    return {"key": key, **fields}


@router.delete("/notes/{surah}/{ayah}", status_code=204)
async def delete_note(payload: Revision, key: str = Depends(verse_key),
                      owner=Depends(qa_history.require_owner)):
    if isinstance(owner, PrivateStore):
        if not await owner.query("note", "DELETE", filters={
            "ref": "eq." + key, "revision": "eq." + payload.revision,
        }):
            raise conflict()
        return Response(status_code=204, headers={"Cache-Control": "private, no-store"})
    try:
        result = await notes().delete_one({"owner": owner, "key": key, "revision": payload.revision})
        if not result.deleted_count:
            raise conflict()
    except PyMongoError:
        raise unavailable() from None
    return Response(status_code=204, headers={"Cache-Control": "private, no-store"})
