"""Resolve evidence cards only from published records. Never infer a grade."""
import asyncio
import re

from fastapi import HTTPException
from services import sunnah_client

_COLL_SLUG_MAP = {
    "sahih al-bukhari": "bukhari", "bukhari": "bukhari",
    "sahih muslim": "muslim", "muslim": "muslim",
    "sunan abu dawood": "abudawud", "sunan abu dawud": "abudawud", "abudawud": "abudawud",
    "jami` at-tirmidhi": "tirmidhi", "jami at-tirmidhi": "tirmidhi", "tirmidhi": "tirmidhi",
    "sunan an-nasa'i": "nasai", "nasai": "nasai",
    "sunan ibn majah": "ibnmajah", "ibn majah": "ibnmajah", "ibnmajah": "ibnmajah",
    "muwatta imam malik": "malik", "malik": "malik", "muwatta": "malik",
}


def retrieve_hadiths_v2(question, limit=8):
    """Select candidate references from the same verified index as the reader."""
    stop = set("the a an is are was were being and how who whom why what when from for about does did with someone anyone has him them important importance say said prophet islam islamic can could should would have this that your you his our their may".split())
    words = dict.fromkeys(w for w in re.findall(r"\w+", question.casefold()) if len(w) >= 3 and w not in stop)
    if not words:
        return []
    query = " ".join((w[:7] if w.startswith("neighbo") else w) + ("*" if len(w) >= 5 else "")
                     for w in list(words)[:8])
    try:
        records = sunnah_client.search(query, None, 1, 40, any_word=True)["results"]
    except sunnah_client.Unavailable:
        return []
    return [r for r in records if r["english"] and
            re.match(r"^(?:sahih|hasan)(?:$| \()", r["authenticity"], re.I)][:limit]


def evidence_context(records):
    lines = [f"{r['collection']}:{r['number']} {r['english'][:800]}" for r in records]
    return "Available Hadith references. Copy only relevant identifiers exactly.\n" + "\n".join(lines)


def candidates(data, key):
    items = data.get(key)
    if isinstance(items, list):
        yield from (item for item in items[:3] if isinstance(item, dict))


async def answer_sources(data, load_surah, library):
    allowed = {(r["collection"], str(r["number"])) for r in library}
    hadiths, verses, seen = [], [], set()
    for item in candidates(data, "custom_hadiths"):
        name = str(item.get("collection", "")).strip().lower()
        slug = _COLL_SLUG_MAP.get(name, name)
        ref = str(item.get("number", "")).strip().lower()
        if slug not in sunnah_client.LIBRARY or not re.fullmatch(r"[1-9][0-9]{0,6}[a-z]{0,3}", ref):
            continue
        if (slug, ref) not in allowed or (slug, ref) in seen:
            continue
        seen.add((slug, ref))
        record = await asyncio.to_thread(sunnah_client.get_hadith, slug, ref)
        if not record or record.get("collection") != slug or str(record.get("number")) != ref:
            continue
        if not record.get("english") or not record.get("source_url"):
            continue
        hadiths.append({
            "collection": slug, "number": ref, "standard_number": ref,
            "english": record["english"], "arabic": record["arabic"],
            "narrator": record.get("narrator", ""),
            "authenticity": record.get("authenticity") or "",
            "grade_authority": record.get("grade_text") or "",
            "source_url": record["source_url"],
        })

    chapters = {}
    for item in candidates(data, "quran_refs"):
        if not all(re.fullmatch(r"[1-9][0-9]{0,2}", str(item.get(k))) for k in ("surah", "ayah")):
            continue
        surah, ayah = int(item["surah"]), int(item["ayah"])
        if surah > 114 or ayah > 286 or (surah, ayah) in seen:
            continue
        seen.add((surah, ayah))
        if surah not in chapters:
            try:
                chapters[surah] = await load_surah(surah, "en.sahih", "ar.alafasy")
            except HTTPException:
                chapters[surah] = None
        chapter = chapters[surah]
        if not chapter or chapter.get("number") != surah or chapter.get("edition") != "en.sahih":
            continue
        verse = next((a for a in chapter["ayahs"] if a["number"] == ayah), None)
        if verse and verse.get("arabic") and verse.get("translation"):
            verses.append({
                "surah": surah, "ayah": ayah, "surah_name": chapter["englishName"],
                "arabic": verse["arabic"], "translation": verse["translation"], "edition": "en.sahih"
            })
    return hadiths, verses
