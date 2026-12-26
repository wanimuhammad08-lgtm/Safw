"""Private Q&A storage shared by the two API entry points."""
import asyncio
import hashlib
import logging
import os
import re
from typing import Optional

import requests
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.errors import PyMongoError

from core.models import AskResponse
from services.supabase_storage import PrivateStore, enabled

router = APIRouter(prefix="/ai")
PAGE_SIZE = 20
_url = None if enabled() else os.getenv("MONGO_URL")
_client = AsyncIOMotorClient(
    _url, serverSelectionTimeoutMS=3000, connectTimeoutMS=3000, socketTimeoutMS=5000
) if _url else None
collection = _client[os.getenv("DB_NAME", "deenguide")].qa_history if _client is not None else None


@router.on_event("startup")
async def prepare_history():
    if enabled():
        if not os.getenv("SUPABASE_URL") or not os.getenv("SUPABASE_KEY"):
            raise RuntimeError("Missing Supabase configuration")
        return
    if collection is None:
        logging.warning("MongoDB is not configured. Q&A history is disabled.")
        return
    try:
        await collection.create_index([("owner", 1), ("_id", -1)])
    except PyMongoError:
        logging.warning("Could not prepare Q&A history index.")


@router.on_event("shutdown")
async def close_history():
    if _client is not None:
        _client.close()


async def history_owner(request: Request) -> str | PrivateStore | None:
    """Never use a client-provided user ID, session ID or URL parameter for access."""
    authorization = request.headers.get("authorization")
    if authorization:
        url, key = os.getenv("SUPABASE_URL"), os.getenv("SUPABASE_KEY")
        if not url or not key:
            raise HTTPException(503, "Account verification is unavailable")
        if not authorization.startswith("Bearer "):
            raise HTTPException(401, "Please sign in again")
        try:
            result = await asyncio.to_thread(
                requests.get, f"{url.rstrip('/')}/auth/v1/user",
                headers={"apikey": key, "Authorization": authorization},
                timeout=5, allow_redirects=False,
            )
            if result.status_code in (401, 403):
                raise HTTPException(401, "Please sign in again")
            result.raise_for_status()
            owner = "account:" + result.json()["id"]
            return PrivateStore(owner, authorization=authorization) if enabled() else owner
        except (requests.RequestException, KeyError, TypeError, ValueError):
            raise HTTPException(503, "Account verification is unavailable") from None

    guest = request.headers.get("x-history-key")
    if guest is None:
        return None
    if not re.fullmatch(r"[0-9a-f]{64}", guest):
        raise HTTPException(401, "Invalid history key")
    owner = "guest:" + hashlib.sha256(guest.encode()).hexdigest()
    return PrivateStore(owner, guest=guest) if enabled() else owner


def require_owner(owner=Depends(history_owner)) -> str | PrivateStore:
    if not owner:
        raise HTTPException(401, "A history key or sign-in is required")
    if not isinstance(owner, PrivateStore) and collection is None:
        raise HTTPException(503, "History is unavailable")
    return owner


async def save_answer(owner, answer):
    if isinstance(owner, PrivateStore):
        try:
            rows = await owner.query("answer", "POST", row={
                "ref": str(ObjectId()),
                "payload": answer.model_dump(mode="json", exclude={"history_saved"}),
            })
            return len(rows) == 1
        except HTTPException:
            logging.warning("Could not save private Q&A history")
            return False
    if not owner or collection is None:
        return False
    try:
        await collection.insert_one({"owner": owner, **answer.model_dump(exclude={"history_saved"})})
        return True
    except PyMongoError:
        logging.warning("Unable to save Q&A history.")
        return False


@router.get("/history")
async def read_history(response: Response, before: Optional[str] = None,
                       owner=Depends(require_owner)):
    response.headers["Cache-Control"] = "private, no-store"
    query = {"owner": owner}
    if before:
        if not ObjectId.is_valid(before):
            raise HTTPException(400, "Invalid history cursor")
        query["_id"] = {"$lt": ObjectId(before)}
    if isinstance(owner, PrivateStore):
        filters = {"order": "ref.desc", "limit": PAGE_SIZE + 1}
        if before:
            filters["ref"] = "lt." + str(ObjectId(before))
        rows = await owner.query("answer", filters=filters)
        page = rows[:PAGE_SIZE]
        return {
            "items": [AskResponse.model_validate(r["payload"]).model_copy(
                update={"history_saved": True}) for r in reversed(page)],
            "before": page[-1]["ref"] if len(rows) > PAGE_SIZE else None,
        }
    try:
        rows = await collection.find(query).sort("_id", -1).to_list(length=PAGE_SIZE + 1)
    except PyMongoError:
        raise HTTPException(503, "History is unavailable") from None
    cursor = str(rows[PAGE_SIZE - 1]["_id"]) if len(rows) > PAGE_SIZE else None
    return {
        "items": [AskResponse(**row, history_saved=True) for row in reversed(rows[:PAGE_SIZE])],
        "before": cursor,
    }


@router.delete("/history", status_code=204)
async def clear_history(owner=Depends(require_owner)):
    if isinstance(owner, PrivateStore):
        await owner.query("answer", "DELETE")
        return Response(status_code=204, headers={"Cache-Control": "private, no-store"})
    try:
        await collection.delete_many({"owner": owner})
    except PyMongoError:
        raise HTTPException(503, "History could not be cleared") from None
    return Response(status_code=204)
