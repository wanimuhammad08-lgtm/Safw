"""Safw study tools. Only public Quran Foundation records enter this cache."""
import asyncio
import hashlib
import html
import json
import re
from functools import lru_cache
import sqlite3
import tempfile
import time
import unicodedata
from pathlib import Path

from fastapi import APIRouter, HTTPException, Query, Response
from pydantic import BaseModel, Field
import ijson
import requests

from services.verse_notes import VERSE_COUNTS, verse_key
from services.verse_study import BASE, CONTENT, fetch, provider_error, service_headers

router = APIRouter(prefix="/quran/library")
ROOT = tempfile.TemporaryDirectory(prefix="safw-library-")
_KEYS = tuple(f"{s}:{n}" for s, count in enumerate(VERSE_COUNTS, 1) for n in range(1, count+1))
_GROUPS = {"quran_core": 1, "translations": 20, "word_by_word_translations": 59}
_lock = asyncio.Lock()
_refresh = {}
_tags = {}


def require(value):
    if not value:
        raise ValueError("Unverified Quran resource")


def canonical(key):
    s, n = map(int, key.split(":"))
    require(1 <= s <= 114 and 1 <= n <= VERSE_COUNTS[s-1] and key == f"{s}:{n}")
    return s, n


def simple(value):
    return "".join(c for c in value if not unicodedata.category(c).startswith("M") and c != "ـ").strip()


def build(group, path, stream):
    # Stream into a new database. Readers see only the last complete version.
    conn = sqlite3.connect(path)
    try:
        conn.executescript("""
            create table meta(key text primary key,value text);
            create table verses(id integer primary key,s integer,n integer,body text,unique(s,n));
            create table chapters(s integer primary key,title text,arabic text);
            create table words(id integer primary key,ref text,pos integer,form text,bare text,unique(ref,pos));
            create table glosses(id integer,ref text,pos integer,body text,unique(id,ref,pos,body));
        """)
        top = {}
        for prefix,event,value in events(stream):
            if prefix in ("resource_group","resource_id","schema_version","sync_sequence") and event in ("string","number"):
                top[prefix] = value
            if prefix != "records.item" or event != "item":
                continue
            item = value
            kind = item.get("record_type")
            if group == "quran_core" and kind == "chapter":
                s = item["chapter_number"]
                require(1 <= s <= 114 and item["verses_count"] == VERSE_COUNTS[s-1])
                conn.execute("insert into chapters values (?,?,?)",(s,item["name_simple"],item["name_arabic"]))
            elif group == "translations" or (group == "quran_core" and kind == "verse"):
                s,n = canonical(item["verse_key"])
                ident = item["verse_id"] if group == "translations" else item["id"]
                require(1 <= ident <= len(_KEYS) and _KEYS[ident-1] == item["verse_key"])
                require((s,n) == (item["chapter_id"],item["verse_number"]))
                if group == "translations":
                    require(item["resource_id"] == 20)
                    body = item["text"]
                else:
                    body = item["text_uthmani"]
                require(isinstance(body,str) and body.strip())
                conn.execute("insert into verses values (?,?,?,?)",(ident,s,n,body))
            elif group == "quran_core" and kind == "word" and item["char_type_name"] == "word":
                ref, pos, form = item["verse_key"], item["position"], item["text_imlaei"]
                canonical(ref)
                require(item["location"] == f"{ref}:{pos}" and pos > 0 and form.strip())
                conn.execute("insert into words values (?,?,?,?,?)",(item["id"],ref,pos,form,simple(form)))
            elif group == "word_by_word_translations" and item.get("char_type_name") == "word":
                require(item["resource_id"] == 59 and item["language_name"] == "english")
                if item.get("text") and item["text"].strip():
                    conn.execute("insert or ignore into glosses values (?,?,?,?)",
                                 (item["word_id"],item["verse_key"],item["position"],item["text"]))
        require(top["resource_group"] == group and top["resource_id"] == _GROUPS[group] and
                top["schema_version"] == 1 and isinstance(top["sync_sequence"],int))
        if group == "quran_core":
            require(conn.execute("select count(*) from chapters").fetchone()[0] == 114)
            require(conn.execute("select count(*) from words").fetchone()[0] == 77429)
            require(conn.execute("select count(*) from (select ref from words group by ref having min(pos)=1 and max(pos)=count(*))").fetchone()[0] == 6236)
            conn.executescript("create index forms on words(form);create index spellings on words(bare);")
        if group in ("quran_core","translations"):
            require(conn.execute("select count(*) from verses").fetchone()[0] == 6236)
        else:
            require(conn.execute("select count(*) from glosses").fetchone()[0] > 0)
        conn.execute("insert into meta values ('sequence',?)",(str(top["sync_sequence"]),))
        conn.commit()
    finally:
        conn.close()


def events(stream):
    current = None
    for prefix,event,value in ijson.parse(stream):
        if prefix == "records.item" and event == "start_map":
            current = ijson.ObjectBuilder()
        if current is None:
            yield prefix,event,value
        else:
            current.event(event,value)
            if prefix == "records.item" and event == "end_map":
                yield prefix,"item",current.value
                current = None


def download(group,headers,path):
    url = BASE + CONTENT + f"resources/snapshots/{group}/{_GROUPS[group]}"
    with requests.get(url,headers=headers,stream=True,timeout=(8,50),allow_redirects=False) as response:
        if response.status_code == 304 and "If-None-Match" in headers:
            return False
        if response.status_code == 410:
            raise HTTPException(410, "Edition unavailable")
        require(response.status_code == 200)
        response.raise_for_status()
        response.raw.decode_content = True
        build(group,path,response.raw)
        _tags[group] = response.headers.get("ETag")
        return True


async def resource(group):
    # One writer per process. Refresh from a complete Content Sync snapshot
    # daily, never by crawling verse endpoints or exposing provider headers.
    async with _lock:
        old, deadline = _refresh.get(group,(None,0))
        if time.monotonic() < deadline:
            if not old:
                raise provider_error()
            return old
        path = Path(ROOT.name) / f"{group}-{time.monotonic_ns()}.db"
        try:
            headers = await service_headers("content")
            if old and old.exists() and _tags.get(group):
                headers = {**headers,"If-None-Match":_tags[group]}
            if not await asyncio.to_thread(download,group,headers,path):
                _refresh[group] = (old,time.monotonic()+86400)
                return old
        except HTTPException:
            _tags.pop(group,None)
            raise
        except Exception:
            _refresh[group] = (None,time.monotonic()+30)
            path.unlink(missing_ok=True)
            raise provider_error() from None
        _refresh[group] = (path,time.monotonic()+86400)
        if old:
            try:
                old.unlink(missing_ok=True)
            except OSError:
                pass
        return path


def connect(path):
    return sqlite3.connect(path.as_uri()+"?mode=ro",uri=True)


def sequence(db):
    return db.execute("select value from meta where key='sequence'").fetchone()[0]


def pack(core,translation,s):
    title,arabic = core.execute("select title,arabic from chapters where s=?",(s,)).fetchone()
    rows = core.execute("select n,body from verses where s=? order by n",(s,)).fetchall()
    extra = dict(translation.execute("select n,body from verses where s=?",(s,))) if translation else {}
    return json.dumps({"source":"quran-foundation","edition":20 if translation else None,
        "versions":[sequence(core),sequence(translation) if translation else None],
        "surah":s,"title":title,"arabic":arabic,
        "verses":[[f"{s}:{n}",body,extra[n] if translation else None] for n,body in rows]},
        ensure_ascii=False,separators=(",",":")).encode()


async def files(english):
    return await resource("quran_core"), await resource("translations") if english else None


def packages(paths,number=None):
    core = connect(paths[0])
    translation = connect(paths[1]) if paths[1] else None
    try:
        if isinstance(number, list):
            return b"".join(pack(core,translation,s) for s in number)
        if number:
            return pack(core,translation,number)
        manifest = []
        for s,title in core.execute("select s,title from chapters order by s"):
            payload = pack(core,translation,s)
            manifest.append({"s":s,"title":title,"count":VERSE_COUNTS[s-1],"bytes":len(payload),
                             "sha256":hashlib.sha256(payload).hexdigest()})
        return {"source":"quran-foundation","chapters":manifest}
    finally:
        core.close()
        if translation:
            translation.close()


@router.get("/packs")
async def manifest(english: bool = False):
    return await asyncio.to_thread(packages,await files(english))


@router.get("/pack-batch")
async def batch(ids: str = Query(...,max_length=40), english: bool = False):
    # Keep a full library download below the API rate limit. The manifest
    # fixes each payload's byte length and digest, even for non-ASCII text.
    try:
        numbers = [int(value) for value in ids.split(",")]
        require(1 <= len(numbers) <= 10 and len(numbers) == len(set(numbers)))
        for s in numbers:
            verse_key(s,1)
    except ValueError:
        raise HTTPException(422, "Select up to ten different surahs") from None
    data = await asyncio.to_thread(packages,await files(english),numbers)
    return Response(content=data,media_type="application/octet-stream",headers={"Cache-Control":"no-store"})


@router.get("/packs/{surah}")
async def chapter(surah: int, english: bool = False):
    verse_key(surah,1)
    data = await asyncio.to_thread(packages,await files(english),surah)
    return Response(content=data,media_type="application/json",headers={"Cache-Control":"no-store"})


@router.get("/topics")
async def topics():
    data = await fetch(CONTENT+"related_verses/relations",{"language":"en"})
    return {"source":"quran-foundation","items":[
        {"id":r["id"],"name":r["name"],"authority":r["source"]["name"]}
        for r in data["relations"] if r.get("name") and (r.get("source") or {}).get("name")]}


@router.get("/topics/{topic}")
async def topic_detail(topic: int, page: int = Query(1,ge=1,le=200)):
    if not 1 <= topic <= 99999:
        raise HTTPException(422,"Invalid topic")
    data = await fetch(CONTENT+f"related_verses/relations/{topic}",{"language":"en","page":page,"per_page":50})
    try:
        relation = data["relation"]
        require(relation["id"] == topic and relation["source"]["name"])
        groups = []
        for group in data["sub_relations"]:
            # The parent is identified by relation.id above. Each subheading
            # has its own related_verse_id, independent of the topic number.
            require(isinstance(group["id"],int) and group["id"] > 0)
            spans = []
            for item in group["verses"]:
                start,end = item["verse_key_from"],item["verse_key_to"]
                require(canonical(start) <= canonical(end))
                spans.append([start,end])
            if spans:
                groups.append({"id":group["id"],"title":group["name"],"spans":spans})
        return {"source":"quran-foundation","title":relation["name"],"authority":relation["source"]["name"],
                "items":groups,"next":data["pagination"].get("next_page")}
    except (ValueError,KeyError,TypeError):
        raise provider_error() from None

def lookup(paths,query,ref,position,exact,page):
    db = connect(paths[0])
    try:
        db.execute("attach database ? as dictionary",(paths[1].as_uri()+"?mode=ro",))
        if ref:
            row = db.execute("select form from words where ref=? and pos=?",(ref,position)).fetchone()
            if not row:
                raise HTTPException(404,"Word location unavailable")
            query = row[0]
        term = query if exact else simple(query)
        if not term or len(term)>90:
            raise HTTPException(422,"Enter an Arabic word")
        column = "form" if exact else "bare"
        total = db.execute("select count(*) from words where "+column+"=?",(term,)).fetchone()[0]
        # Join on all three coordinates. Alternative glosses are never chosen by order.
        rows = db.execute("""
            select w.id,w.ref,w.pos,w.form,
            (select case when count(*)=1 then min(body) end from dictionary.glosses
             where id=w.id and ref=w.ref and pos=w.pos) as meaning
            from words w where w."""+column+"""=? order by cast(w.ref as integer),
            cast(substr(w.ref,instr(w.ref,':')+1) as integer),w.pos limit 20 offset ?""",(term,(page-1)*20))
        results = []
        for ident,key,pos,form,meaning in rows:
            body = db.execute("select body from verses where s=? and n=?",canonical(key)).fetchone()[0]
            results.append({"id":ident,"key":key,"position":pos,"form":form,"meaning":meaning,"verse":body})
        return {"source":"quran-foundation","edition":59,"form":query,"total":total,"items":results}
    finally:
        db.close()


@router.get("/dictionary")
async def dictionary(q: str = Query("",max_length=90), location: str = Query("",max_length=14),
                     exact: bool = True, page: int = Query(1,ge=1,le=4000)):
    ref,pos = "",0
    if location:
        try:
            ref,raw = location.rsplit(":",1)
            canonical(ref)
            pos = int(raw)
            require(1 <= pos <= 300)
        except ValueError:
            raise HTTPException(422,"Invalid word location") from None
    elif not simple(q):
        raise HTTPException(422,"Enter a word")
    paths = await resource("quran_core"), await resource("word_by_word_translations")
    return await asyncio.to_thread(lookup,paths,q.strip(),ref,pos,exact,page)


# Whole ayahs chosen from the same headings of the Foundation subject index.
# Check the source still links both passages before presenting each exercise.
_PAIRS = ((1,"2:35","7:19"),(1,"2:34","20:116"),(1,"17:61","18:50"),(2,"2:126","14:35"))


def comparison(path,refs):
    db = connect(path)
    try:
        return [{"key":ref,"verse":db.execute("select body from verses where s=? and n=?",canonical(ref)).fetchone()[0]} for ref in refs]
    finally:
        db.close()


def passage_tokens(text):
    # Only the comparison key is folded. All displayed text comes from the snapshot.
    # Decompose Latin letters only. Decomposing Arabic would also remove
    # hamza from ؤ and ئ when we strip combining marks below.
    text = re.sub(r"[^\W\d_]", lambda m: unicodedata.normalize("NFD", m[0])
                  if unicodedata.name(m[0], "").startswith("LATIN ") else m[0], text)
    folded = simple(text.casefold()).translate(str.maketrans("أإآٱى", "ااااي"))
    return " ".join(re.findall(r"[^\W_]+", folded))


def clean_translation(body):
    return html.unescape(re.sub(r"<[^>]*>", "", re.sub(
        r"<sup\b[^>]*>.*?</sup>", "", body, flags=re.I | re.S)))


@lru_cache(maxsize=2)
def phrase_index(path, english):
    db = connect(path)
    try:
        if english:
            rows = ((f"{s}:{n}", clean_translation(body))
                    for s, n, body in db.execute("select s,n,body from verses order by id"))
        else:
            rows = db.execute("""select ref, group_concat(form,' ') from
                (select ref,form from words order by ref,pos) group by ref""")
        index = {ref: " " + passage_tokens(text) + " " for ref, text in rows}
        require(index.keys() == set(_KEYS) and all(len(t) > 2 for t in index.values()))
        return tuple(index[key] for key in _KEYS)
    finally:
        db.close()


def phrase_matches(paths, term, page):
    index = phrase_index(paths[1] or paths[0], bool(paths[1]))
    needle = " " + term + " "
    matches = [key for key, text in zip(_KEYS, index) if needle in text]
    records = comparison(paths[0], matches[(page-1)*12:page*12])
    if paths[1]:
        for item, version in zip(records, comparison(paths[1], [r["key"] for r in records])):
            require(item["key"] == version["key"])
            item["translation"] = clean_translation(version["verse"])
    return {"source":"quran-foundation", "edition":20 if paths[1] else None,
            "total":len(matches), "items":records}


class PhraseQuery(BaseModel):
    phrase: str = Field(min_length=1, max_length=180)
    page: int = Field(default=1, ge=1, le=520)


@router.post("/passages")
async def find_passages(query: PhraseQuery, response: Response):
    # Keep typed and confirmed speech out of URLs, caches and access logs.
    response.headers["Cache-Control"] = "no-store"
    term = passage_tokens(query.phrase)
    arabic = bool(re.search("[ء-ي]", term))
    latin = bool(re.search("[a-z]", term))
    if arabic == latin or len(term) < 2:
        raise HTTPException(422, "Enter a phrase in Arabic or English")
    return await asyncio.to_thread(phrase_matches, await files(latin), term, query.page)


def practice_words(path, surah, first, last):
    db = connect(path)
    try:
        words = []
        for n in range(first, last+1):
            ref = f"{surah}:{n}"
            rows = db.execute("select id,pos,form from words where ref=? order by pos", (ref,)).fetchall()
            require(rows and all(pos == i and form.strip() for i, (_,pos,form) in enumerate(rows,1)))
            words.extend({"id":ident,"key":ref,"pos":pos,"form":form} for ident,pos,form in rows)
        return {"source":"quran-foundation","script":"imlaei","words":words}
    finally:
        db.close()


@router.get("/practice-words")
async def recitation_words(surah: int, first: int, last: int):
    if not 1 <= surah <= 114 or not 1 <= first <= last <= VERSE_COUNTS[surah-1] or last-first >= 10:
        raise HTTPException(422, "Select one to ten consecutive ayahs")
    try:
        return await asyncio.to_thread(practice_words, await resource("quran_core"), surah, first, last)
    except ValueError:
        raise provider_error() from None


@router.get("/similar/{number}")
async def similar(number: int):
    if not 1 <= number <= len(_PAIRS):
        raise HTTPException(404,"Practice pair unavailable")
    topic,left,right = _PAIRS[number-1]
    data = await topic_detail(topic,1)
    for group in data["items"]:
        if all(any(canonical(start)<=canonical(ref)<=canonical(end) for start,end in group["spans"]) for ref in (left,right)):
            rows = await asyncio.to_thread(comparison,await resource("quran_core"),[left,right])
            return {"source":"quran-foundation","authority":data["authority"],"topic":topic,"title":group["title"],
                    "items":rows,"total":len(_PAIRS)}
    raise HTTPException(404,"This pair is no longer available from the index.")
