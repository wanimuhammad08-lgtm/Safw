"""Safw's Hadith routes. Synchronous FastAPI handlers run in its worker pool."""
import logging
from fastapi import APIRouter, HTTPException, Query
from services import sunnah_client as source
from services.sunnah_index import Unavailable, db

router = APIRouter()


def call(fn, *args):
    try:
        return fn(*args)
    except Unavailable as exc:
        if exc.status == 404:
            raise HTTPException(404, "This reference is unavailable from Sunnah.com.") from None
        if exc.status == 409:
            raise HTTPException(409, "This number has multiple entries. Select one from the book.") from None
        logging.warning("Sunnah.com API status %s", exc.status)
        raise HTTPException(503, "Sunnah.com is temporarily unavailable. Please try again later.") from None


def paged(data, page, size):
    return {**data, "page":page, "per_page":size, "total_pages":(data["total"]+size-1)//size}


@router.get("/hadith/v2/books")
def catalog():
    books = call(source.library)
    return {"books": books, "loaded_all": all(c["indexed"]>=c["count"] for c in books if c["slug"]!="forty")}


@router.get("/hadith/collections")
def collections():
    return call(source.library)


@router.get("/hadith/v2/search")
def search(q: str = Query("",max_length=180), book: str | None = None, book_number: str | None = None, grade: str | None = Query(None,max_length=120),
           page: int = Query(1,ge=1,le=100000), per_page: int = Query(20,ge=1,le=50)):
    result = call(source.search, q.strip(), book, page, per_page, grade, False, book_number)
    return paged(result,page,per_page)


@router.get("/hadith/search")
def legacy(q: str = Query("",max_length=180), collection: str | None = None, authenticity: str | None = None,
           limit: int = Query(50,ge=1,le=50), page: int = Query(1,ge=1,le=100000)):
    result = call(source.search,q.strip(),collection,page,limit,authenticity)
    return {**paged(result,page,limit),"count":len(result["results"])}


@router.get("/hadith/v2/{collection}/info")
def info(collection: str):
    item = next((c for c in call(source.get_collections) if c["slug"]==collection), None)
    if not item:
        raise HTTPException(404, "Unknown collection")
    return {**item, "total_hadith":item["count"], "total_books":len(call(source.get_books,collection)), "short_intro":item["intro"]}


@router.get("/hadith/v2/{collection}/chapters")
def books(collection: str):
    return {"book":collection,"chapters":call(source.get_books,collection)}


@router.get("/hadith/v2/{collection}/chapter/{book}")
def read(collection: str, book: str, page: int = Query(1,ge=1,le=100000), per_page: int = Query(20,ge=1,le=50)):
    return paged(call(source.read_book,collection,book,page,per_page),page,per_page)


@router.get("/hadith/v2/{collection}/{ref}")
def detail(collection: str, ref: str, book: str | None = None, position: int | None = Query(None,ge=1,le=100000)):
    return call(source.detail,collection,ref,book,position)


def indexed_count():
    with db() as conn:
        return conn.execute("SELECT count(*) FROM records").fetchone()[0]
