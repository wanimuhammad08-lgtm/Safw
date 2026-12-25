"""Bilingual Sunnah.com v1 reader. The provider's text, numbering and grades stay together."""
import json
import re
from datetime import datetime, timezone
from urllib.parse import quote

from services.sunnah_index import ALIASES, Unavailable, book_number, clean, db, fetch, init, load_page, metadata, normal, number

init()

# Distinct reader collections. The "forty" catalog repeats three of these.
LIBRARY = (
    "bukhari", "muslim", "nasai", "abudawud", "tirmidhi", "ibnmajah", "ahmad",
    "adab", "shamail", "nawawi40", "riyadussalihin", "mishkat", "bulugh", "hisn",
    "virtues", "thulathiyyat", "qudsi40", "shahwaliullah40",
)


def language(items, lang):
    return next((item for item in items if item.get("lang") == lang), {})


def names():
    return {c["name"]: clean(language(c["collection"], "en").get("title")) or c["name"]
            for c in metadata()}


def get_collections():
    with db() as conn:
        catalogs = {r["slug"]: json.loads(r["payload"]) for r in conn.execute("SELECT slug,payload FROM meta WHERE slug!=''")}
        counts = dict(conn.execute("SELECT slug,count(*) FROM records GROUP BY slug"))
    result = []
    for c in metadata():
        slug = c["name"]
        en, ar = (language(c["collection"], lang) for lang in ("en", "ar"))
        n = int(c.get("totalAvailableHadith") or 0)
        if slug in catalogs:
            n = sum(int(book.get("numberOfHadith") or 0) for book in catalogs[slug])
        result.append({"slug":slug, "name":clean(en.get("title")) or slug, "name_ar":clean(ar.get("title")),
                       "book_count":sum(1 for b in catalogs[slug] if b.get("numberOfHadith")) if slug in catalogs else None,
                       "count":n, "indexed":counts.get(slug,0), "has_chapters":c.get("hasChapters")=="yes",
                       "intro":clean(en.get("shortIntro")), "loaded":slug in catalogs, "source":"sunnah-api"})
    return result


def library():
    books = {c["slug"]: c for c in get_collections()}
    return [books[key] for key in LIBRARY if key in books]


def get_books(slug):
    if slug not in names():
        raise Unavailable(404)
    result = []
    for b in metadata(slug):
        n = book_number(slug, b["bookNumber"])
        if not b.get("numberOfHadith"):
            continue
        en, ar = (language(b["book"], lang) for lang in ("en","ar"))
        result.append({"number":n, "title":clean(en.get("name")) or ("Introduction" if n=="introduction" else "Book "+n),
                       "title_ar":clean(ar.get("name")), "first":b.get("hadithStartNumber"),
                       "last":b.get("hadithEndNumber"), "count":int(b["numberOfHadith"])})
    return sorted(result, key=lambda b: (b["number"]!="introduction", b["first"] or 0))


def book_info(slug, book):
    item = next((b for b in get_books(slug) if b["number"]==book), None)
    if not item:
        raise Unavailable(404)
    return item


def body_text(value):
    return "\n".join(re.sub(r"\s+", " ", p).strip() for p in clean(re.sub(
        r"(?i)<p[^>]*>", "\n", (value or "").replace("\n"," "))).splitlines() if p.strip())


def parse(raw, titles, pos=None, checked=None, ambiguous=False):
    slug, book = raw["collection"], str(raw.get("bookNumber",""))
    ref = number(raw["hadithNumber"])
    en, ar = (language(raw["hadith"], lang) for lang in ("en","ar"))
    english, arabic = body_text(en.get("body")), body_text(ar.get("body"))
    if not english and not arabic:
        raise Unavailable(404)
    grades = []
    for entry in (en, ar):
        for value in entry.get("grades") or []:
            grade = {"grade":clean(value.get("grade")), "graded_by":clean(value.get("graded_by")), "lang":entry["lang"]}
            if grade["grade"] and grade not in grades:
                grades.append(grade)
    narrator = re.match(r"^(Narrated [^:\n]{1,135}):", english)
    first = grades[0] if grades else {}
    identity = f"{slug}-{ref}"
    if ambiguous or not ref or slug in ("bulugh","mishkat","thulathiyyat","malik") or book=="introduction":
        identity += "-"+str(en.get("urn") or ar.get("urn") or f"{book}-{pos}")
    urn = en.get("urn") or ar.get("urn")
    direct = not ambiguous and re.fullmatch(r"[0-9]+[a-z]*", ref) and not (slug == "muslim" and book == "introduction")
    path = f"{slug}:{ref}" if direct else f"urn/{urn}" if urn else slug
    return {"id":identity, "collection":slug, "collection_name":titles[slug],
            "source_url":"https://sunnah.com/"+path, "arabic_urn":ar.get("urn"), "english_urn":en.get("urn"),
            "number":int(ref) if ref.isdigit() else ref, "standard_number":ref,
            "english":english, "arabic":arabic, "narrator":narrator.group(1) if narrator else "",
            "grades":grades, "authenticity":first.get("grade",""), "grade_text":first.get("graded_by",""),
            "chapter_id":raw.get("chapterId"), "chapter_number":en.get("chapterNumber") or ar.get("chapterNumber"),
            "chapter_title":clean(en.get("chapterTitle")), "chapter_title_ar":clean(ar.get("chapterTitle")),
            "book_number":book, "position":pos, "urn":en.get("urn") or ar.get("urn"),
            "source":"sunnah-api", "version":"v1",
            "checked":datetime.fromtimestamp(checked, timezone.utc).date().isoformat() if checked else datetime.now(timezone.utc).date().isoformat()}


def from_rows(rows, titles):
    return [parse(json.loads(r["payload"]), titles, r["pos"], r["checked"], r["ambiguous"]) for r in rows]


ROWS = """SELECT r.*,p.checked,
          EXISTS(SELECT 1 FROM records other WHERE other.slug=r.slug AND other.ref=r.ref
                 AND other.rowid!=r.rowid) AS ambiguous FROM records r JOIN pages p
          ON r.slug=p.slug AND r.book=p.book AND p.page=1+(r.pos-1)/100 """


def read_book(slug, book, page, size):
    if slug == "forty" and book in ALIASES:
        slug = ALIASES[book]
    info = book_info(slug, book)
    start = (page-1)*size
    if start >= info["count"]:
        raise Unavailable(404)
    total = load_page(slug, book, 1+start//100)
    end = min(start+size,total)
    if end > start and (end-1)//100 != start//100:
        load_page(slug, book, 1+(end-1)//100)
    with db() as conn:
        records = conn.execute(ROWS+"WHERE r.slug=? AND r.book=? AND pos>? AND pos<=? ORDER BY pos",
                               (slug,book,start,end)).fetchall()
        sections = conn.execute("""SELECT min(pos) AS first, json_extract(payload,'$.chapterId') AS id,
            payload FROM records WHERE slug=? AND book=? GROUP BY id,
            json_extract(payload,'$.hadith[0].chapterTitle'),
            json_extract(payload,'$.hadith[1].chapterTitle') ORDER BY first""",(slug,book)).fetchall()
    chapters = []
    for section in sections:
        parts = json.loads(section["payload"])["hadith"]
        en, ar = (language(parts, lang) for lang in ("en","ar"))
        title = clean(en.get("chapterTitle")) or clean(ar.get("chapterTitle"))
        if title:
            chapters.append({"first":section["first"], "title":title, "title_ar":clean(ar.get("chapterTitle")),
                             "number":en.get("chapterNumber") or ar.get("chapterNumber")})
    return {"book":slug, "chapter":info, "total":total, "sections":chapters, "results":from_rows(records,names())}


def detail(slug, ref, book=None, position=None):
    ref = number(normal(str(ref)))
    titles = names()
    if slug not in titles or not re.fullmatch(r"[a-z0-9,.:_-]{1,40}",ref):
        raise Unavailable(404)
    if position and book:
        data = read_book(slug,book,position,1)
        if data["results"]:
            item = data["results"][0]
            if ref == item["standard_number"] or ref == "urn-"+str(item["urn"]):
                return item
        raise Unavailable(404)
    with db() as conn:
        rows = conn.execute(ROWS+"WHERE r.slug=? AND r.ref=? AND (? IS NULL OR r.book=?) LIMIT 2",
                            (slug,ref,book,book)).fetchall()
    if len(rows)==1:
        return from_rows(rows,titles)[0]
    if len(rows)>1 or slug=="forty":
        raise Unavailable(409)
    formatted = re.sub(r"(?<=\d)(?=[a-z]+$)", " ", ref)
    for value in dict.fromkeys([formatted,ref]):
        try:
            raw = fetch(f"/{slug}/hadiths/{quote(value,safe='')}")
        except Unavailable as exc:
            if exc.status == 404:
                continue
            raise
        if raw.get("collection")==slug and number(raw.get("hadithNumber"))==ref and (not book or str(raw.get("bookNumber"))==book):
            return parse(raw,titles)
    raise Unavailable(404)


def get_hadith(collection, number):
    try:
        return detail(collection,number)
    except Unavailable:
        return None


def search_terms(query, any_word=False):
    # Never pass arbitrary query syntax through to SQLite. Allow quoted phrases,
    # prefixes and OR groups. Unquoted words are intersected by default.
    groups = []
    for group in re.split(r"\s+OR\s+", normal(query), flags=re.I)[:12]:
        terms = []
        for phrase, word, wildcard in re.findall(r'"([^"]+)"|(\w+)(\*?)', group)[:20]:
            value = " ".join(re.findall(r"\w+", phrase or word))
            if value and (phrase or value!="and"):
                terms.append('"'+value+'"'+wildcard)
        if terms:
            groups.append("("+(" OR " if any_word else " AND ").join(terms)+")")
    return " OR ".join(groups)


def search(query, slug, page, size, grade=None, any_word=False, book_number=None):
    titles = names()
    if slug and slug not in titles:
        raise Unavailable(404)
    if slug == "forty":
        slugs = list(ALIASES.values())
    else:
        slugs = [slug] if slug else []
    where, args, order = [], [], "r.slug,r.book,r.pos"
    sql = ROWS
    if slugs:
        where.append("r.slug IN ("+",".join("?" for _ in slugs)+")")
        args.extend(slugs)
    if book_number:
        where.append("r.book=?")
        args.append(book_number)
    if query:
        ref = number(normal(query))
        if re.fullmatch(r"\d+[a-z]?", ref):
            where.append("(r.ref=? OR (r.ref GLOB ? AND length(r.ref)=?))")
            args.extend([ref, ref+"[a-z]", len(ref)+1])
        else:
            expression = search_terms(query,any_word)
            if not expression:
                return {"total":0,"results":[]}
            sql += " JOIN words ON words.rowid=r.rowid "
            where.append("words MATCH ?")
            args.append(expression)
            order = "words.rank,r.rowid"
    if grade:
        where.append("""EXISTS (SELECT 1 FROM json_each(r.payload,'$.hadith') lang,
                json_each(lang.value,'$.grades') g WHERE lower(json_extract(g.value,'$.grade'))=lower(?))""")
        args.append(grade)
    sql += " WHERE "+(" AND ".join(where) if where else "1")
    with db() as conn:
        count = conn.execute("SELECT count(*) FROM ("+sql+")",args).fetchone()[0]
        rows = conn.execute(sql+" ORDER BY "+order+" LIMIT ? OFFSET ?",[*args,size,(page-1)*size]).fetchall()
        indexed = conn.execute("SELECT count(*) FROM records").fetchone()[0]
    return {"total":count, "results":from_rows(rows,titles), "indexed":indexed}
