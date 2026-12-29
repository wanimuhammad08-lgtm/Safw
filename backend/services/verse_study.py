"""Read-only Quran Foundation resources for the verse reader.

The registry key quran-foundation identifies the provider, not an endorsement
of an individual author's comments. No community content is used for AI.
"""
import asyncio
import html
import os
import re
import time
from typing import Literal, Optional

import requests
from fastapi import APIRouter, Depends, HTTPException, Query

from services.verse_notes import verse_key

router = APIRouter(prefix="/quran")
_tokens = {}
_locks = {"content": asyncio.Lock(), "post.read": asyncio.Lock(), "qiraat.read": asyncio.Lock()}
BASE = "https://apis.quran.foundation/"
CONTENT = "content/api/v4/"
LIMIT = 6


def text(value):
    if not isinstance(value, str):
        return ""
    value = re.sub(r"<sup\b[^>]*>.*?</sup>", "", value, flags=re.I | re.S)
    value = re.sub(r"<br\b[^>]*>|</(?:p|li|div|h\d)>", "\n", value, flags=re.I)
    value = html.unescape(re.sub(r"</?[A-Za-z][^>]*>", "", value))
    return re.sub(r"\n{3,}", "\n\n", value.replace("\r", "")).strip()


def provider_error():
    return HTTPException(502, "Quran Foundation could not load this resource. Please retry.")


async def service_headers(scope):
    client = os.getenv("QURAN_FOUNDATION_CLIENT_ID")
    secret = os.getenv("QURAN_FOUNDATION_CLIENT_SECRET")
    if not client or not secret:
        raise HTTPException(503, "Study resources are not configured")
    async with _locks[scope]:
        token, expiry = _tokens.get(scope, (None, 0))
        if not token or time.monotonic() >= expiry:
            try:
                response = await asyncio.to_thread(
                    requests.post, "https://oauth2.quran.foundation/oauth2/token",
                    auth=(client, secret), timeout=10, allow_redirects=False,
                    data={"grant_type": "client_credentials", "scope": scope},
                )
                if scope == "qiraat.read" and response.status_code in (400, 403):
                    raise HTTPException(403, "Qira'at permission is required")
                response.raise_for_status()
                data = response.json()
                token = data["access_token"]
                _tokens[scope] = token, time.monotonic() + max(0, int(data["expires_in"]) - 120)
            except (requests.RequestException, KeyError, ValueError, TypeError):
                raise provider_error() from None
    return {"x-auth-token": token, "x-client-id": client}


async def fetch(path, params, scope="content"):
    for attempt in range(2):
        headers = await service_headers(scope)
        try:
            response = await asyncio.to_thread(
                requests.get, BASE + path, params=params, headers=headers, timeout=12, allow_redirects=False
            )
            if response.status_code == 401 and not attempt:
                _tokens.pop(scope, None)
                continue
            if scope == "qiraat.read":
                if response.status_code == 404:
                    return {"junctures": [], "verse": {"verse_key": path.split("/")[-1]}}
                if response.status_code == 403:
                    raise HTTPException(403, "Qira'at permission is required")
            if (response.status_code == 404 and scope == "content"
                    and path.startswith(CONTENT + "tafsirs/") and "/by_ayah/" in path):
                raise HTTPException(404, "This tafsir has no entry for the requested verse.")
            if response.status_code != 200:
                raise provider_error()
            data = response.json()
            if not isinstance(data, dict):
                raise provider_error()
            return data
        except (requests.RequestException, ValueError):
            raise provider_error() from None


def matching_post(post, chapter, verse, category):
    # Use the moderated QDC feed only. Discard drafts, reported posts, private
    # posts, different categories and broad chapter-only matches.
    return (
        post.get("postTypeId") == category and post.get("global") is True
        and not post.get("draft") and not post.get("reported")
        and post.get("moderationStatus") == 2 and post.get("reviewStatus") == 1
        and any(r.get("chapterId") == chapter and (r.get("from") or 0) <= verse <= (r.get("to") or 0)
                for r in post.get("references") or [])
    )


async def posts(key, kind, page):
    chapter, verse = map(int, key.split(":"))
    category = 1 if kind == "reflections" else 2
    data = await fetch("quran-reflect/v1/posts/feed", {
        "tab": "qdc", "languages": 2, "filter[postTypeIds]": category,
        "filter[references][0][chapterId]": chapter,
        "filter[references][0][from]": verse, "filter[references][0][to]": verse,
        "page": page, "limit": LIMIT,
    }, "post.read")
    items = []
    for post in data["data"]:
        if not matching_post(post, chapter, verse, category):
            continue
        author = post.get("author") or {}
        name = text(author.get("fullName") or author.get("username"))
        body = text(post.get("body"))
        if body and name and str(post.get("id")).isdigit():
            items.append({"id": str(post["id"]), "author": name, "body": body,
                          "url": "https://quranreflect.com/posts/" + str(post["id"])})
    return items, page < data["pages"]


async def answers(key, page):
    data = await fetch(CONTENT + "answers/by_ayah/" + key, {"language": "en", "page": page, "pageSize": LIMIT})
    items = []
    for question in data["questions"]:
        if question.get("status") != "Published":
            continue
        body = "\n\n".join(text(a["body"]) for a in question.get("answers", []) if a.get("status") == "Published")
        if body:
            items.append({"id": str(question["id"]), "title": text(question["body"]), "body": body})
    return items, page * LIMIT < data["totalCount"]


async def hadiths(key, page):
    data = await fetch(CONTENT + "hadith_references/by_ayah/" + key + "/hadiths",
                       {"page": page, "limit": LIMIT, "language": "en"})
    approved = {"bukhari": ("Sahih al-Bukhari", "Imam al-Bukhari"), "muslim": ("Sahih Muslim", "Imam Muslim")}
    items = []
    for record in data["hadiths"]:
        collection = record.get("collection")
        number = str(record.get("hadithNumber", ""))
        if collection not in approved or not re.fullmatch(r"\d+[a-z]?", number):
            continue
        langs = {entry["lang"]: entry for entry in record["hadith"]}
        entry = langs.get("en") or {}
        grade = next((g for g in entry.get("grades") or [] if g.get("grade") == "Sahih"), None)
        if not grade or not text(entry.get("body")):
            continue
        title, authority = approved[collection]
        items.append({
            "id": f"{collection}:{number}", "source": collection + "-corpus", "title": f"{title} {number}",
            "body": text(entry["body"]), "arabic": text(langs.get("ar", {}).get("body")),
            "grade": grade["grade"], "authority": text(grade.get("graded_by")) or authority,
            "url": f"https://sunnah.com/{collection}:{number}",
        })
    return items, data["has_more"]


async def qiraat(key, page):
    data = await fetch(CONTENT + "qiraat/matrix/by_verse/" + key, {"language": "en"}, "qiraat.read")
    if data["verse"]["verse_key"] != key:
        raise provider_error()
    names = {r["id"]: text(r.get("translated_name") or r.get("name")) for r in data.get("readers", [])}
    transmitters = {r["id"]: text(r.get("translated_name") or r.get("name"))
                    for r in data.get("transmitters", [])}
    items = []
    for point in data["junctures"]:
        for reading in point["readings"]:
            attrs = []
            for cell in reading["matrix"]["cells"]:
                reader = names.get(cell["reader_id"])
                via = transmitters.get(cell.get("transmitter_id"))
                if reader and (cell.get("transmitter_id") is None or via):
                    attrs.append(reader + (" · " + via if via else ""))
            arabic = text(reading.get("text_uthmani") or reading.get("text"))
            if not arabic or not attrs:
                continue
            descriptions = reading.get("explanations") or [reading.get("explanation") or {}]
            lines = [text(reading.get("translation"))]
            for note in descriptions:
                if text(note.get("text")):
                    lines.append(" — ".join(filter(None, [text(note["text"]), text(note.get("source"))])))
            items.append({"id": str(reading["id"]), "arabic": arabic,
                          "title": text(reading.get("transliteration")), "readers": attrs,
                          "body": "\n\n".join(filter(None, lines)),
                          "url": "https://quran.com/" + key.replace(":", "/") + "/qiraat"})
    return items, False


# These languages need the current Content API. The public v4 host silently
# returns English for several of them. Send only the word glosses to the client.
WORD_LANGS = {"fr": "french", "zh": "chinese", "sd": "sindhi", "sq": "albanian",
              "ml": "malayalam", "dv": "divehi", "inh": "ingush"}


@router.get("/word-meanings/{surah}/{language}")
async def word_meanings(surah: int, language: str, page: int = Query(1, ge=1, le=6)):
    if language not in WORD_LANGS or not 1 <= surah <= 114:
        raise HTTPException(422, "Unsupported chapter or word language")
    data = await fetch(CONTENT + "verses/by_chapter/" + str(surah), {
        "language": language, "words": "true", "page": page, "per_page": 50
    })
    result = {}
    try:
        for verse in data["verses"]:
            key = verse_key(surah, verse["verse_number"])
            if key != verse["verse_key"]:
                raise provider_error()
            glosses = {}
            for word in verse["words"]:
                if word["char_type_name"] != "word":
                    continue
                translation = word.get("translation") or {}
                if (translation.get("language_name") or "").lower().startswith(WORD_LANGS[language]):
                    glosses[str(word["position"])] = text(translation.get("text"))
            result[key] = glosses
    except (KeyError, ValueError, TypeError, AttributeError):
        raise provider_error() from None
    return {"source": "quran-foundation", "language": language, "verses": result}


async def related(key, page):
    data = await fetch(CONTENT + "related_verses/by_key/" + key,
                       {"page": page, "per_page": LIMIT, "language": "en"})
    refs = {}
    for r in data["related_verses"]:
        start = r["verse_key_from"]
        if start != key and re.fullmatch(r"\d{1,3}:\d{1,3}", start):
            refs.setdefault(start, r)
    items = []
    if refs:
        result = await fetch(CONTENT + "verses/filter", {
            "filters": ",".join(refs), "fields": "text_uthmani", "translations": 20, "per_page": LIMIT
        })
        for verse in result["verses"]:
            start = verse["verse_key"]
            if start not in refs:
                continue
            ref = refs[start]
            tr = next((t for t in verse.get("translations") or [] if t["resource_id"] == 20), None)
            items.append({
                "id": start, "title": text(ref["chapter_name_from"]), "relation": text(ref["relation"]),
                "end": ref["verse_key_to"], "arabic": verse["text_uthmani"],
                "body": text(tr["text"]) if tr else "", "translator": "Saheeh International",
            })
    return items, bool(data["pagination"].get("next_page"))


@router.get("/study/{surah}/{ayah}/{kind}")
async def study(kind: Literal["lessons", "reflections", "related", "answers", "hadith", "qiraat"],
                key: str = Depends(verse_key), page: int = Query(1, ge=1, le=1000)):
    try:
        if kind in ("lessons", "reflections"):
            items, more = await posts(key, kind, page)
        else:
            items, more = await {"related": related, "answers": answers, "hadith": hadiths, "qiraat": qiraat}[kind](key, page)
    except (TypeError, ValueError, KeyError, AttributeError):
        raise provider_error() from None
    return {"verse": key, "source": "quran-foundation", "kind": kind, "items": items,
            "next": page + 1 if more else None}


@router.get("/reflections/{surah}/{ayah}")
async def reflections(key: str = Depends(verse_key)):
    result = await study("reflections", key, 1)
    return {"posts": result["items"]}


@router.get("/reader-editions")
async def reader_editions():
    data = await fetch(CONTENT + "resources/translations", {"language": "en"})
    fields = ("id", "name", "author_name", "slug", "language_name")
    try:
        return [{field: item.get(field) for field in fields} for item in data["translations"]
                if isinstance(item["id"], int) and item.get("name") and item.get("language_name")]
    except (KeyError, TypeError, AttributeError):
        raise provider_error() from None


@router.get("/reader-editions/{surah}")
async def reader_translations(surah: int, ids: str = Query(..., pattern=r"^[1-9]\d{0,5}(,[1-9]\d{0,5}){0,9}$"),
                              page: int = Query(1, ge=1, le=6), ayah: Optional[int] = None):
    # Use the authenticated content catalog when the public host omits an edition.
    key = verse_key(surah, ayah if ayah is not None else 1)
    path = "verses/by_key/" + key if ayah is not None else "verses/by_chapter/" + str(surah)
    params = {"translations": ids, "per_page": 50, "page": page}
    if ayah is None:
        params.update(words="true", word_fields="text_uthmani", language="en", mushaf=19)
    data = await fetch(CONTENT + path, params)
    word_rows = {}
    allowed = {int(n) for n in ids.split(",")}
    try:
        rows = [data["verse"]] if ayah is not None else data["verses"]
        result = {}
        for v in rows:
            actual = verse_key(surah, v["verse_number"])
            if actual != v["verse_key"] or (ayah is not None and actual != key):
                raise provider_error()
            if actual in result:
                raise provider_error()
            if ayah is None:
                words = []
                for pos, word in enumerate(v["words"], start=1):
                    arabic = word["text_uthmani"]
                    if (word["position"] != pos or not isinstance(word["id"], int)
                            or not isinstance(arabic, str) or not arabic.strip()):
                        raise provider_error()
                    gloss = word.get("translation") or {}
                    english = gloss.get("text") if gloss.get("language_name") == "english" else None
                    words.append([word["id"], arabic, english if isinstance(english, str) else None])
                word_rows[actual] = words
            result[actual] = [{"resource_id": t["resource_id"], "text": t["text"]}
                              for t in v.get("translations") or []
                              if t["resource_id"] in allowed and isinstance(t.get("text"), str)]
        return {"source": "quran-foundation", "verses": result, "words": word_rows}
    except (KeyError, TypeError, AttributeError):
        raise provider_error() from None


@router.get("/reader-footnote/{note_id}")
async def reader_footnote(note_id: int):
    if note_id <= 0:
        raise HTTPException(422, "Invalid footnote")
    data = await fetch(CONTENT + "foot_notes/" + str(note_id), {})
    value = (data.get("foot_note") or {}).get("text")
    if not isinstance(value, str):
        raise provider_error()
    return {"text": value}


@router.get("/reader-tafsirs")
async def reader_tafsirs():
    data = await fetch(CONTENT + "resources/tafsirs", {"language": "en"})
    editions = data.get("tafsirs")
    if not isinstance(editions, list):
        raise provider_error()
    return [{k: item[k] for k in ("id", "name", "language_name")}
            for item in editions if isinstance(item, dict)
            and isinstance(item.get("id"), int) and 1 <= item["id"] <= 99999
            and all(isinstance(item.get(k), str) and item[k].strip()
                    for k in ("name", "language_name"))]


@router.get("/reader-info/{surah}")
async def reader_info(surah: int, language: Literal["en", "ar", "ur"] = "en"):
    verse_key(surah, 1)
    data = await fetch(f"{CONTENT}chapters/{surah}/info", {"language": language})
    item = data.get("chapter_info")
    # The provider may silently fall back to English for an unavailable locale.
    resources = {"en": 1030, "ar": 1028, "ur": 1051}
    if (not isinstance(item, dict) or item.get("chapter_id") != surah
            or item.get("resource_id") != resources[language]
            or not all(isinstance(item.get(k), str) and item[k].strip()
                       for k in ("source", "text"))):
        raise provider_error()
    return {"chapter_id": surah, "language": language, "resource_id": item["resource_id"],
            "source": item["source"], "text": item["text"], "provider": "quran-foundation"}


@router.get("/reader-tafsir/{edition}/{surah}/{ayah}")
async def reader_tafsir(edition: int, surah: int, ayah: int):
    key = verse_key(surah, ayah)
    if not 1 <= edition <= 99999:
        raise HTTPException(422, "Invalid tafsir edition")
    data = await fetch(f"{CONTENT}tafsirs/{edition}/by_ayah/{key}", {})
    item = data.get("tafsir")
    if not isinstance(item, dict) or item.get("resource_id") != edition:
        raise provider_error()
    refs = item.get("verses")
    if (not isinstance(refs, dict) or key not in refs
            or not all(k.startswith(f"{surah}:") for k in refs)
            or not isinstance(item.get("resource_name"), str)):
        raise provider_error()
    # Some editions return an identified verse group with an empty body
    # rather than a 404. A malformed or unrelated record is still an error.
    if "text" not in item or not isinstance(item["text"], (str, type(None))):
        raise provider_error()
    if not (item["text"] or "").strip():
        raise HTTPException(404, "This tafsir has no entry for the requested verse.")
    return {"resource_id": edition, "resource_name": item["resource_name"],
            "verses": list(refs), "text": item["text"], "source": "quran-foundation"}


@router.get("/reader-indopak/{surah}")
async def reader_indopak(surah: int, page: int = Query(1, ge=1, le=6)):
    verse_key(surah, (page - 1) * 50 + 1)
    data = await fetch(CONTENT + "verses/by_chapter/" + str(surah), {
        "words": "true", "word_fields": "text_indopak_nastaleeq",
        "mushaf": 7, "page": page, "per_page": 50,
    })
    result = {}
    try:
        for i, verse in enumerate(data["verses"], start=(page - 1) * 50 + 1):
            key = verse_key(surah, i)
            if key != verse["verse_key"]:
                raise provider_error()
            words = []
            for pos, word in enumerate(verse["words"], start=1):
                glyph = word["text_indopak_nastaleeq"]
                if (pos != word["position"] or not isinstance(glyph, str)
                        or not glyph.strip() or not isinstance(word["id"], int)):
                    raise provider_error()
                words.append([word["id"], glyph])
            result[key] = words
    except (KeyError, TypeError, AttributeError):
        raise provider_error() from None
    return {"source": "quran-foundation", "verses": result}
