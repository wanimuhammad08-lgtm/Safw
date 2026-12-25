"""Rebuild the reviewed field corrections from the local Sunnah.com v1 Hisn cache.

No network or inference. Each selection refers to the same Hisn number, and is
bound to the original HisnMuslim record approved in dua_evidence.json.
"""
import hashlib
import html
import json
import re
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
# Reports about actions or virtues with no prescribed utterance in either feed.
GUIDANCE = {24, 26, 115, 140, 149, 219, 220, 222, 223, 228, 229,
            248, 249, 251, 252, 253, 267}
# Non-recited narration interleaved with the Latin text. Line numbers are
# zero-based within the source transliteration span, before removing blanks.
RECITED = {
    99: [*range(5), *range(6, 12), *range(13, 20)], 119: [0, 2],
    146: [1, 2, 3], 151: [1, 2], 188: [1, 3, 5], 195: [1, 2, 3],
    217: [1, *range(3, 12)], 236: [1, 2, 4, *range(6, 13)], 243: [1, 3],
    250: [1, 2, 3], 254: [1], 256: [1, 2], 257: [1, 2, 3, 4], 260: [3],
    261: [1, 2, 3, 4], 262: [*range(2, 8), 10], 263: [2],
    264: [1, 3], 265: [1, 2, 3, 4, 5],
}
LATIN = set(RECITED) | {
    22, 23, 66, 69, 73, 74, 75, 76, 77, 78, 80, 81, 82, 86, 87, 91,
    93, 94, 96, 97, 100, 101, 106, 134, 135, 138, 148, 153, 198, 235, 237,
}
ENGLISH = {23, 24, 30, 35, 43, 66, 69, 86, 99, 106, 119, 134, 138, 149, 151,
           153, 184, 188, 214, 234, 236, 239, 243, 267}


def spans(body, name):
    pattern = f'<span class="{name}">(.*?)</span>'
    for part in re.findall(pattern, body, re.S):
        part = re.sub(r"<sup>\d+</sup>", "", part)
        if "<" in part:
            raise ValueError("Nested source markup needs review")
        yield html.unescape(part).strip()


def clean(value):
    return " ".join(value.split())


def correction(number, body, raw):
    result = {}
    if number in GUIDANCE:
        if raw.get("LANGUAGE_ARABIC_TRANSLATED_TEXT", "").strip() or any(
            v.strip(" -") for v in spans(body, "transliteration")
        ):
            raise ValueError(f"Check new wording in Hisn {number}")
        result["guidance"] = True
    if number in LATIN:
        lines = "\n".join(spans(body, "transliteration")).splitlines()
        if number == 78:
            result["evening_transliteration"] = clean(" ".join(lines[6:]))
            lines = lines[:4]
        if number in RECITED:
            lines = [lines[index] for index in RECITED[number]]
        if number in {217, 243}:
            lines[0] = lines[0].split(" (three times)")[0]
        result["transliteration"] = "\n".join(map(clean, lines)).strip()
    if number in ENGLISH:
        value, = spans(body, "translation")
        result["translation"] = clean(value)

    if number == 22:
        # The call and response were both embedded in the English field.
        original = raw["TRANSLATED_TEXT"]
        call = original.split("says: ")[1].split(" ‘")[0]
        reply = original.split("should say: ")[1].split(" ‘")[0]
        result["translation"] = original.replace(call + " ", "").replace(reply + " ", "")
        calls = re.findall(r"Hayya [^()]+?(?= \()", body)
        if len(calls) != 2:
            raise ValueError("Review the two calls in Hisn 22")
        result["transliteration"] = " / ".join(calls) + "\n" + result["transliteration"]
    if number == 74:
        # This edition also quotes the end of 3:159 after the invocation.
        quote = raw["LANGUAGE_ARABIC_TRANSLATED_TEXT"].split("Allah has said:")[1].split(")")[0]
        result["transliteration"] += "\n\n" + quote
    if number == 69:
        # Only the opening phrases are said 33 times, not the concluding words.
        result["partial_repeat"] = True
    if number in {77, 80, 81}:
        notes = next(spans(body, "hisn_english_reference")).splitlines()
        phrases, meanings = [], []
        for line in notes[:2 if number == 77 else 1]:
            phrase, meaning = line.split(': "', 1)
            phrases.append(re.split(r"should say[:,]? ", phrase)[1])
            meanings.append(meaning.rstrip('"'))
        result["evening_transliteration"] = "\n".join(phrases)
        result["evening_translation"] = "\n".join(meanings)
        result["translation"] = raw["TRANSLATED_TEXT"].split("(Note:")[0].strip()
        if number == 80:
            value = next(spans(body, "translation")).split("(Recite")[0]
            result["translation"] = clean(value.replace("morning 1", "morning"))
    if number == 78:
        morning, evening = raw["TRANSLATED_TEXT"].split("[In the evening:]")
        result["translation"] = morning.strip()
        result["evening_translation"] = evening.strip()
    if number == 142:
        result.update(transliteration=raw["TRANSLATED_TEXT"].split()[1],
                      translation=raw["TRANSLATED_TEXT"].split("[")[1].split("]")[0])
    if number == 188:
        result["translation"] = result["translation"].replace(
            "When someone says Yarḥamukallāh to you then you should say:", "Then you should say:")
    if number in {214, 234, 239}:
        pairs = re.findall(r"(Allāhu Akbar|Subḥānallāh) \(([^)]+)\)", result["translation"])
        result["transliteration"] = "\n".join(dict.fromkeys(phrase for phrase, _ in pairs))
        for phrase, meaning in pairs:
            result["translation"] = result["translation"].replace(f"{phrase} ({meaning})", f"“{meaning}”")
        if number == 239:
            result["translation"] = result["translation"].replace(pairs[0][0], f"“{pairs[0][1]}”")
    if number == 238:
        original = raw["TRANSLATED_TEXT"]
        pairs = re.findall(r"(Allaahu Akbar|Allaahu Ahad|Laa ilaaha illallaah) \(([^)]+)\)", original)
        if len(pairs) != 3:
            raise ValueError("Review Hisn 238")
        result["transliteration"] = "\n".join(phrase for phrase, _ in pairs)
        for phrase, meaning in pairs:
            original = original.replace(f"{phrase} ({meaning})", f"“{meaning}”")
        result["translation"] = original
    if number == 258:
        result["transliteration"] = raw["LANGUAGE_ARABIC_TRANSLATED_TEXT"].split("should say: (")[1].split(")")[0]
    return result


def build():
    raw = json.loads((DATA / "duas_raw.json").read_bytes())["English"]
    approved = json.loads((DATA / "dua_evidence.json").read_bytes())["entries"]
    source = {int(r["ID"]): (t["ID"], r) for t in raw for r in t["TEXT"]}
    out = {}
    with sqlite3.connect((ROOT / ".cache/sunnah-v1.sqlite").as_uri() + "?mode=ro", uri=True) as db:
        for number in sorted(GUIDANCE | LATIN | ENGLISH | {142, 238, 258}):
            payload, = db.execute("SELECT payload FROM records WHERE slug='hisn' AND ref=?",
                                  (str(number),)).fetchone()
            en = next(h for h in json.loads(payload)["hadith"] if h["lang"] == "en")
            topic, record = source[number]
            encoded = json.dumps([topic, record], sort_keys=True, ensure_ascii=False, separators=(",", ":"))
            if hashlib.sha256(encoded.encode()).hexdigest() != approved[str(number)]["raw_sha256"]:
                raise ValueError(f"Unreviewed change in Hisn {number}")
            fields = correction(number, en["body"], record)
            if any(not value for value in fields.values()):
                raise ValueError(f"Missing field in Hisn {number}")
            out[str(number)] = {
                "raw_sha256": approved[str(number)]["raw_sha256"],
                "english_urn": en["urn"],
                "body_sha256": hashlib.sha256(en["body"].encode()).hexdigest(),
                **fields,
            }
    return {"source": "sunnah-api", "version": "v1", "collection": "hisn",
            "checked": "2026-12-24", "entries": out}


if __name__ == "__main__":
    (DATA / "dua_readings.json").write_text(
        json.dumps(build(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
