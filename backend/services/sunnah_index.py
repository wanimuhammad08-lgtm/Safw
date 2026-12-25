"""Server-only, resumable local search index of Sunnah.com v1 responses."""
import html
import json
import os
import re
import sqlite3
import threading
import time
import unicodedata
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import quote

import requests
from dotenv import load_dotenv

BASE = Path(__file__).resolve().parents[1]
load_dotenv(BASE / ".env")
DB = BASE / ".cache" / "sunnah-v1.sqlite"
API = "https://api.sunnah.com/v1/collections"
ALIASES = {"1": "nawawi40", "2": "qudsi40", "3": "shahwaliullah40"}
_session = threading.local()


def book_number(slug, value):
    # The catalog calls Ash-Shama'il 368–369 "-8", but the book endpoint
    # and both individual records identify the same book as "8b".
    return "8b" if slug == "shamail" and str(value) == "-8" else str(value)


class Unavailable(Exception):
    def __init__(self, status):
        self.status = status
        super().__init__(f"Sunnah.com response {status}")


def fetch(path="", page=1):
    """Pace all bulk requests, including multi-page collection catalogs."""
    if not getattr(_session, "syncing", False):
        return _request(path, page)
    for retry in range(3):
        delay = getattr(_session, "next_request", 0) - time.monotonic()
        if delay > 0:
            time.sleep(delay)
        _session.next_request = time.monotonic() + 1.35
        try:
            return _request(path, page)
        except Unavailable as error:
            if error.status not in (429, 502, 503, 504) or retry == 2:
                raise
            wait = max(65 * (retry + 1), getattr(error, "retry_after", 0))
            if wait > 300:
                raise
            print("Provider unavailable", error.status, "retrying in", wait, "seconds", flush=True)
            time.sleep(wait)


def _request(path, page):
    key = os.getenv("SUNNAH_API_KEY")
    if not key:
        raise Unavailable(503)
    if not hasattr(_session, "client"):
        _session.client = requests.Session()
    try:
        response = _session.client.get(API + path, params={"limit": 100, "page": page},
                                       headers={"X-API-Key": key}, timeout=(5, 25), allow_redirects=False)
        if response.status_code != 200:
            error = Unavailable(response.status_code)
            after = response.headers.get("Retry-After", "")
            error.retry_after = int(after) if after.isdecimal() else 0
            raise error
        return response.json()
    except (requests.RequestException, ValueError):
        raise Unavailable(502) from None


def clean(value):
    text = re.sub(r"(?i)</p>|<br\s*/?>", "\n", str(value or ""))
    return html.unescape(re.sub(r"<[^>]*>", "", text)).strip()


def normal(text):
    text = unicodedata.normalize("NFKD", text.lower()).translate(str.maketrans("ىٱ۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "يا01234567890123456789"))
    return "".join(c for c in text if c != "ـ" and not unicodedata.combining(c))


def number(raw):
    return re.sub(r"\s+", "", str(raw)).lower()


@contextmanager
def db():
    DB.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB, timeout=15)
    connection.row_factory = sqlite3.Row
    try:
        with connection:
            yield connection
    finally:
        connection.close()


def init():
    with db() as conn:
        conn.executescript("""
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS meta (slug TEXT PRIMARY KEY, payload TEXT, checked INTEGER);
            CREATE TABLE IF NOT EXISTS pages (slug TEXT, book TEXT, page INTEGER, total INTEGER,
                checked INTEGER, PRIMARY KEY(slug,book,page));
            CREATE TABLE IF NOT EXISTS records (slug TEXT, book TEXT, pos INTEGER, ref TEXT, payload TEXT,
                PRIMARY KEY(slug,book,pos));
            CREATE INDEX IF NOT EXISTS lookup ON records(slug,ref);
            CREATE VIRTUAL TABLE IF NOT EXISTS words USING fts5(body, tokenize='unicode61');
        """)


def metadata(slug="", refresh=False):
    with db() as conn:
        saved = conn.execute("SELECT * FROM meta WHERE slug=?", (slug,)).fetchone()
    if saved and not refresh and time.time()-saved["checked"] < 86400:
        return json.loads(saved["payload"])
    path = "/" + quote(slug, safe="") + "/books" if slug else ""
    result = []
    try:
        for i in range(1, 25):
            response = fetch(path, i)
            result.extend(response["data"])
            if not response.get("next"):
                break
        if not result and saved:
            raise Unavailable(502)
    except Unavailable:
        if saved and not refresh:
            return json.loads(saved["payload"])
        raise
    with db() as conn:
        conn.execute("INSERT OR REPLACE INTO meta VALUES (?,?,?)", (slug, json.dumps(result, ensure_ascii=False), int(time.time())))
    return result


def load_page(slug, book, page, refresh=False):
    with db() as conn:
        row = conn.execute("SELECT total,checked FROM pages WHERE slug=? AND book=? AND page=?", (slug, book, page)).fetchone()
    if row and not refresh and time.time()-row["checked"] < 7*86400:
        return row["total"]
    try:
        data = fetch(f"/{quote(slug, safe='')}/books/{quote(book, safe='')}/hadiths", page)
    except Unavailable:
        if row and not refresh:
            return row["total"]
        raise
    total = int(data["total"])
    start = (page-1)*100
    if total <= start or len(data["data"]) != min(100, total - start):
        raise Unavailable(502)
    values = []
    for pos, item in enumerate(data["data"], start+1):
        if item["collection"] != slug or str(item["bookNumber"]) != book:
            raise Unavailable(502)
        body = " ".join(clean(part.get("body")) + " " + clean(part.get("chapterTitle"))
                        for part in item["hadith"] if part["lang"] in ("ar", "en"))
        values.append((pos, number(item["hadithNumber"]), json.dumps(item, ensure_ascii=False), normal(body)))
    with db() as conn:
        conn.execute("BEGIN IMMEDIATE")
        where = "slug=? AND book=? AND ((pos>? AND pos<=?) OR pos>?)"
        args = (slug, book, start, start+100, total)
        conn.execute("DELETE FROM words WHERE rowid IN (SELECT rowid FROM records WHERE "+where+")", args)
        conn.execute("DELETE FROM records WHERE "+where, args)
        for pos, ref, payload, body in values:
            rid = conn.execute("INSERT INTO records VALUES(?,?,?,?,?)", (slug, book, pos, ref, payload)).lastrowid
            conn.execute("INSERT INTO words(rowid,body) VALUES(?,?)", (rid, body))
        conn.execute("INSERT OR REPLACE INTO pages VALUES (?,?,?,?,?)", (slug, book, page, total, int(time.time())))
    return total


def sync(refresh=False):
    """Cache only API-published pages. Stop on quota errors and resume from completed pages."""
    _session.syncing = True
    try:
        _sync(refresh)
    finally:
        _session.syncing = False


def _sync(refresh):
    init()
    catalog = metadata(refresh=refresh)
    books = {}
    for c in catalog:
        slug = c["name"]
        if not c.get("totalAvailableHadith") or slug == "forty":
            continue
        books[slug] = metadata(slug, refresh)
    queue = []
    for slug, rows in books.items():
        for i, b in enumerate(rows):
            n = int(b.get("numberOfHadith") or 0)
            for page in range(1, (n+99)//100+1):
                queue.append((i+page-1, slug, book_number(slug, b["bookNumber"]), page))
    print("API pages scheduled", len(queue), flush=True)
    with db() as conn:
        done = {tuple(r) for r in conn.execute("SELECT slug,book,page FROM pages WHERE checked>?", (time.time()-7*86400,))}
    for index, (_, slug, book, page) in enumerate(sorted(queue)):
        if not refresh and (slug,book,page) in done:
            continue
        load_page(slug, book, page, refresh)
        if index % 40 == 0:
            print("Progress", index+1, len(queue), flush=True)
    with db() as conn:
        print("Indexed", conn.execute("SELECT COUNT(*) FROM records").fetchone()[0], "records", flush=True)


if __name__ == "__main__":
    import sys
    sync("--refresh" in sys.argv)
