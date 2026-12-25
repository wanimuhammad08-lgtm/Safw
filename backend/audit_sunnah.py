"""Read-only audit of the reader against stored, original Sunnah.com API payloads.

Run from backend after indexing: python audit_sunnah.py.
Use --live to verify the running loopback server instead of the isolated router.
"""
import json
import re
import sys
from collections import Counter
from html.parser import HTMLParser

from fastapi import FastAPI
from fastapi.testclient import TestClient
from httpx import Client

from routes.hadith import router
from services.sunnah_index import db
from services.sunnah_client import LIBRARY


class VisibleText(HTMLParser):
    """Compare visible text independently of the reader's HTML conversion."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []

    def handle_data(self, data):
        self.parts.append(data)

    def handle_starttag(self, tag, attrs):
        if tag in ("p", "br"):
            self.parts.append(" ")

    def handle_endtag(self, tag):
        if tag == "p":
            self.parts.append(" ")


def text(html, *, preserve_word_breaks=False):
    parser = VisibleText()
    parser.feed(html or "")
    parser.close()
    visible = "".join(parser.parts)
    return " ".join(visible.split()) if preserve_word_breaks else re.sub(r"\s+", "", visible)


def audit(api):
    counts, issues, ids = Counter(), [], set()

    def get(path, **params):
        res = api.get("/api/hadith/v2/" + path, params=params)
        res.raise_for_status()
        return res.json()

    def check(ok, key, field):
        if not ok:
            issues.append((key, field))

    with db() as conn:
        collections = get("books")["books"]
        check([c["slug"] for c in collections] == list(LIBRARY), "catalog", "collections")
        for c in collections:
            slug = c["slug"]
            books = get(slug + "/chapters")["chapters"]
            check(bool(books) and len(books) == c["book_count"], slug, "book count")
            for book in books:
                num = book["number"]
                rows = conn.execute("SELECT payload FROM records WHERE slug=? AND book=? ORDER BY pos",
                                    (slug, num)).fetchall()
                check(len(rows) == book["count"], (slug, num), "source count")
                received = []
                for start in range(0, book["count"], 50):
                    data = get(f"{slug}/chapter/{num}", page=1+start//50, per_page=50)
                    received.extend(data["results"])
                check(len(received) == len(rows), (slug, num), "reader count")
                for pos, (row, item) in enumerate(zip(rows, received), 1):
                    raw = json.loads(row[0])
                    key = (slug, num, pos)
                    check(item["source"] == "sunnah-api" and item["version"] == "v1" and item["checked"]
                          and item["source_url"].startswith("https://sunnah.com/"), key, "source")
                    check((item["collection"], item["book_number"], item["position"]) == key and
                          raw["collection"] == slug and str(raw["bookNumber"]) == num, key, "position")
                    check(item["standard_number"] == re.sub(r"\s+", "", str(raw["hadithNumber"])).lower(),
                          key, "number")
                    check(item["id"] not in ids, key, "duplicate identifier")
                    ids.add(item["id"])
                    languages = {v["lang"]: v for v in raw["hadith"]}
                    grades = []
                    for lang, field in (("en", "english"), ("ar", "arabic")):
                        part = languages[lang]
                        check(text(part.get("body"), preserve_word_breaks=True) == " ".join(item[field].split()),
                              key, field)
                        check(item[field+"_urn"] == part.get("urn"), key, field+" URN")
                        chapter = "chapter_title_ar" if lang == "ar" else "chapter_title"
                        check(text(part.get("chapterTitle")) == re.sub(r"\s+", "", item[chapter]), key, chapter)
                        counts[field if item[field] else "missing "+field] += 1
                        for g in part.get("grades") or []:
                            tag = (lang, text(g["grade"]), text(g.get("graded_by")))
                            if tag[1] and tag not in grades:
                                grades.append(tag)
                    check(grades == [(g["lang"], text(g["grade"]), text(g["graded_by"]))
                                     for g in item["grades"]], key, "grade or authority")
                    counts["graded" if grades else "no separate grade"] += 1
                    counts["records"] += 1
                counts["books"] += 1
            counts["collections"] += 1
            print(slug, counts["records"], "records checked so far", len(issues), "issues", flush=True)
    print(dict(counts), "issues", len(issues), issues[:15], flush=True)
    if issues:
        raise SystemExit(1)


if __name__ == "__main__":
    app = FastAPI()
    app.include_router(router, prefix="/api")
    with (Client(base_url="http://127.0.0.1:8001", timeout=45, trust_env=False)
          if "--live" in sys.argv else TestClient(app)) as client:
        audit(client)
