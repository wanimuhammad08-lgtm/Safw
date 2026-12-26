"""Per-request Supabase storage. The Data API independently checks ownership with RLS."""
import logging
import os

import httpx
from fastapi import HTTPException


logging.getLogger("httpx").setLevel(logging.WARNING)


def enabled():
    return os.getenv("SAFW_STORAGE") == "supabase"


class PrivateStore:
    def __init__(self, owner, *, authorization=None, guest=None):
        self.owner = owner
        self._headers = {"apikey": os.environ["SUPABASE_KEY"]}
        if authorization:
            self._headers["Authorization"] = authorization
        elif guest:
            self._headers["X-History-Key"] = guest
        else:
            raise ValueError("Private storage requires a verified owner")

    async def query(self, kind, method="GET", *, filters=None, row=None, merge=False):
        params = {"select": "ref,payload,revision"}
        if method != "POST":
            params.update(owner="eq." + self.owner, kind="eq." + kind)
        if filters:
            params.update(filters)
        if method == "POST":
            row = {**row, "owner": self.owner, "kind": kind}
        headers = {**self._headers, "Prefer": "return=representation"}
        if merge:
            headers["Prefer"] += ",resolution=merge-duplicates"
        url = os.environ["SUPABASE_URL"].rstrip("/") + "/rest/v1/safw_items"
        try:
            async with httpx.AsyncClient(timeout=12, follow_redirects=False) as client:
                response = await client.request(method, url, headers=headers, params=params, json=row)
            if response.status_code == 409:
                raise HTTPException(409, "This entry changed elsewhere. Reload before saving.")
            response.raise_for_status()
            rows = response.json()
            if not isinstance(rows, list):
                raise ValueError("Invalid storage response")
            return rows
        except (httpx.HTTPError, ValueError):
            raise HTTPException(503, "Private storage is temporarily unavailable") from None

    async def list_notes(self):
        items = []
        # Supabase limits responses to 1,000 rows by default.
        while len(items) < 6236:
            rows = await self.query("note", filters={
                "order": "ref.asc", "limit": 500, "offset": len(items)
            })
            items.extend(row["payload"] for row in rows)
            if len(rows) < 500:
                break
        items.sort(key=lambda note: note["updated"], reverse=True)
        return {"items": items}
