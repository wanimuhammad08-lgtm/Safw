"""Scoped note tests use random identities on local Mongo only."""
import os
from pathlib import Path
import secrets
import sys
from urllib.parse import urlsplit
from unittest.mock import Mock

from fastapi import FastAPI
from fastapi.testclient import TestClient
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from dotenv import load_dotenv
load_dotenv(Path(__file__).resolve().parents[1] / ".env")
from services import qa_history, verse_notes, verse_study
from motor.motor_asyncio import AsyncIOMotorClient


def guest():
    return {"X-History-Key": secrets.token_hex(32)}


def test_notes(monkeypatch):
    url = os.environ.get("MONGO_URL","")
    if urlsplit(url).hostname not in ("127.0.0.1", "localhost"):
        pytest.skip("Requires local MongoDB")
    db = AsyncIOMotorClient(url, serverSelectionTimeoutMS=3000)
    monkeypatch.setattr(qa_history, "collection", db[os.getenv("DB_NAME","deenguide")].qa_history)
    app = FastAPI()
    app.include_router(verse_notes.router)
    path = "/quran/notes"
    item = path + "/1/1"
    a,b = guest(), guest()
    monkeypatch.setenv("SUPABASE_URL", "https://example.invalid")
    monkeypatch.setenv("SUPABASE_KEY", "test")
    identity = Mock(status_code=200)
    identity.json.return_value = {"id": secrets.token_hex(16)}
    monkeypatch.setattr(qa_history.requests, "get", Mock(return_value=identity))
    account = {**a, "Authorization": "Bearer testing"}
    with TestClient(app) as client:
        try:
            places = "/quran/reading-places"
            assert client.get(places).status_code == 401
            assert client.put(places+"/4", headers=a, json={"surah": 1, "ayah": 1}).status_code == 422
            assert client.put(places+"/1", headers=a, json={"surah": 1, "ayah": 8}).status_code == 422
            for slot in range(1, 4):
                result = client.put(places+f"/{slot}", headers=a, json={"surah": 1, "ayah": slot})
                assert result.json() == {"key": f"1:{slot}"}
            assert client.get(places, headers=a).json()["places"] == ["1:1", "1:2", "1:3"]
            for other in (account, b):
                assert client.get(places, headers=other).json()["places"] == [None]*3
            assert client.put(places+"/2", headers=a, json=None).json() == {"key": None}
            assert client.get(places, headers=a).json()["places"] == ["1:1", None, "1:3"]
            assert client.get(path).status_code == 401
            assert client.put(item, headers=a, json={"text":" "}).status_code == 422
            assert client.put(item, headers=a, json={"owner":"other","text":"test"}).status_code == 422
            assert client.put(path+"/1/8", headers=a, json={"text":"test"}).status_code == 422
            assert client.put(path+"/115/1", headers=a, json={"text":"test"}).status_code == 422
            for who in [a,account]:
                assert client.get(path,headers=who).json()["items"] == []
                result=client.put(item,headers=who,json={"text":"First test draft"})
                assert result.status_code == 200
                assert "no-store" in result.headers["cache-control"]
                original=result.json()
                assert set(original)=={"key","revision","text","updated"}
                assert client.put(item,headers=who,json={"text":"Duplicate"}).status_code==409
                assert client.get(path,headers=b).json()["items"]==[]
                revision={"revision":original["revision"]}
                assert client.request("DELETE",item,headers=b,json=revision).status_code==409
                change={**revision,"text":"Edited test draft"}
                assert client.put(item,headers=b,json=change).status_code==409
                assert client.put(item,headers=who,json=change).status_code==200
                assert client.put(item,headers=who,json=change).status_code==409
                assert client.request("DELETE",item,headers=who,json=revision).status_code==409
                restored=client.get(path,headers=who).json()["items"]
                assert len(restored)==1 and restored[0]["text"]=="Edited test draft"
        finally:
            for who in [a,account]:
                for note in client.get(path,headers=who).json()["items"]:
                    assert client.request("DELETE",item,headers=who,json={"revision":note["revision"]}).status_code==204
                assert client.get(path,headers=who).json()["items"]==[]
            import hashlib
            from pymongo import MongoClient
            with MongoClient(url) as cleanup:
                owner = "guest:" + hashlib.sha256(a["X-History-Key"].encode()).hexdigest()
                cleanup[os.getenv("DB_NAME", "deenguide")].reading_places.delete_one({"_id": owner})
            db.close()


def test_verse_and_feed_validation(monkeypatch):
    assert len(verse_notes.VERSE_COUNTS)==114 and sum(verse_notes.VERSE_COUNTS)==6236
    app=FastAPI()
    app.include_router(verse_study.router)
    row={"postTypeId":2,"global":True,"reviewStatus":1,"moderationStatus":2,"references":[{"chapterId":2,"from":250,"to":255}],
         "id":234,"body":"<p>Test</p>","author":{"fullName":"Test author","private":"hidden"}}
    async def feed(path, params, scope):
        assert scope=="post.read"
        assert params["filter[references][0][from]"]==255 and params["filter[postTypeIds]"]==2
        return {"pages":2, "data":[row,{**row,"draft":True},{**row,"global":False},{**row,"postTypeId":1},
                                    {**row,"reported":True},{**row,"references":[]},{**row,"reviewStatus":0}]}
    monkeypatch.setattr(verse_study,"fetch",feed)
    with TestClient(app) as client:
        assert client.get("/quran/study/1/9/lessons").status_code==422
        assert client.get("/quran/study/2/255/anything").status_code==422
        result=client.get("/quran/study/2/255/lessons").json()
        assert result["verse"]=="2:255" and result["next"]==2
        assert result["items"]==[{"id":"234","body":"Test","author":"Test author","url":"https://quranreflect.com/posts/234"}]


def test_additional_languages_and_qiraat(monkeypatch):
    app = FastAPI()
    app.include_router(verse_study.router)

    async def resource(path, params, scope="content"):
        if path.endswith("/verses/by_chapter/1"):
            return {"verses": [{"verse_key": "1:1", "verse_number": 1, "words": [
                {"char_type_name": "word", "position": 1, "translation": {"language_name": "french", "text": "test"}},
                {"char_type_name": "word", "position": 2, "translation": {"language_name": "english", "text": "skip"}},
            ]}]}
        assert scope == "qiraat.read" and path.endswith("qiraat/matrix/by_verse/1:4")
        return {"verse": {"verse_key": "1:4"}, "readers": [{"id": 1, "translated_name": "test"}],
                "junctures": [{"readings": [{"id": 1, "text": "test", "matrix": {"cells": [{"reader_id": 1}]}}]}]}

    monkeypatch.setattr(verse_study, "fetch", resource)
    with TestClient(app) as client:
        assert client.get("/quran/word-meanings/1/fr").json()["verses"] == {"1:1": {"1": "test"}}
        assert client.get("/quran/word-meanings/1/unknown").status_code == 422
        assert client.get("/quran/study/1/4/qiraat").json()["items"][0]["readers"] == ["test"]


def test_catalog_supplement(monkeypatch):
    app = FastAPI()
    app.include_router(verse_study.router)

    async def resource(path, params):
        if path.endswith("resources/translations"):
            return {"translations": [{"id": 1120, "name": "test", "language_name": "urdu", "internal": "omit"}]}
        assert path.endswith("verses/by_key/1:2")
        return {"verse": {"verse_key": "1:2", "verse_number": 2, "translations": [
            {"resource_id": 1120, "text": "test", "internal": "omit"}, {"resource_id": 20, "text": "ignore"}
        ]}}

    monkeypatch.setattr(verse_study, "fetch", resource)
    with TestClient(app) as client:
        path = "/quran/reader-editions"
        assert "internal" not in client.get(path).json()[0]
        assert client.get(path+"/1?ids=1120&ayah=2").json()["verses"] == {"1:2": [{"resource_id": 1120, "text": "test"}]}
        assert client.get(path+"/1?ids=abc").status_code == 422
        assert client.get(path+"/1?ids=1120&ayah=8").status_code == 422


def test_reader_distinguishes_missing_tafsir_from_provider_outage(monkeypatch):
    app = FastAPI()
    app.include_router(verse_study.router)

    async def headers(scope):
        return {}

    response = Mock(status_code=404)
    monkeypatch.setattr(verse_study, "service_headers", headers)
    monkeypatch.setattr(verse_study.requests, "get", Mock(return_value=response))
    with TestClient(app) as client:
        route = "/quran/reader-tafsir/14/11/47"
        assert client.get(route).status_code == 404
        response.status_code = 503
        assert client.get(route).status_code == 502


def test_reader_tafsir_verifies_edition_and_ayah_group(monkeypatch):
    app = FastAPI()
    app.include_router(verse_study.router)
    item = {"resource_id": 169, "resource_name": "test", "text": "test",
            "verses": {"105:1": {}, "105:2": {}}, "private": "excluded"}

    async def resource(path, params):
        assert path.endswith("/tafsirs/169/by_ayah/105:2")
        return {"tafsir": item}

    monkeypatch.setattr(verse_study, "fetch", resource)
    path = "/quran/reader-tafsir/169/105/"
    with TestClient(app) as client:
        assert client.get(path + "6").status_code == 422
        result = client.get(path + "2").json()
        assert result["verses"] == ["105:1", "105:2"] and "private" not in result
        for empty in (None, "", " "):
            item["text"] = empty
            assert client.get(path + "2").status_code == 404
        item["text"] = "test"
        item["resource_id"] = 1
        assert client.get(path + "2").status_code == 502
        item["resource_id"] = 169
        for refs in ({"104:9": {}, "105:2": {}}, {"105:1": {}}):
            item["verses"] = refs
            assert client.get(path + "2").status_code == 502


def test_reader_indopak_binds_positions_to_verse(monkeypatch):
    app = FastAPI()
    app.include_router(verse_study.router)
    word = {"position": 1, "id": 1, "text_indopak_nastaleeq": "test"}

    async def resource(path, params):
        assert params["word_fields"] == "text_indopak_nastaleeq"
        return {"verses": [{"verse_key": "1:1", "words": [word]}]}

    monkeypatch.setattr(verse_study, "fetch", resource)
    with TestClient(app) as client:
        url = "/quran/reader-indopak/1"
        assert client.get(url + "?page=2").status_code == 422
        assert client.get(url).json()["verses"] == {"1:1": [[1, "test"]]}
        word["position"] = 2
        assert client.get(url).status_code == 502


def test_reader_info_and_catalog_validate_source(monkeypatch):
    app = FastAPI()
    app.include_router(verse_study.router)
    info = {"chapter_id": 2, "resource_id": 1030, "source": "test", "text": "test", "private": "omit"}

    async def resource(path, params):
        if path.endswith("/resources/tafsirs"):
            return {"tafsirs": [{"id": 169, "name": "test", "language_name": "english",
                                  "private": "omit"}, None, {"id": 42}]}
        assert path.endswith("chapters/2/info")
        return {"chapter_info": info}

    monkeypatch.setattr(verse_study, "fetch", resource)
    with TestClient(app) as client:
        assert client.get("/quran/reader-tafsirs").json() == [
            {"id": 169, "name": "test", "language_name": "english"}]
        url = "/quran/reader-info/2"
        assert client.get("/quran/reader-info/115").status_code == 422
        assert client.get(url + "?language=unknown").status_code == 422
        assert "private" not in client.get(url).json()
        assert client.get(url + "?language=ur").status_code == 502
        info["resource_id"] = 1051
        assert client.get(url + "?language=ur").json()["language"] == "ur"
        info["chapter_id"] = 1
        assert client.get(url + "?language=ur").status_code == 502


def test_reader_editions_only_returns_ordered_word_fields(monkeypatch):
    app = FastAPI()
    app.include_router(verse_study.router)
    word = {"id": 10, "position": 1, "text_uthmani": "test", "internal": "omit",
            "translation": {"language_name": "english", "text": "meaning"}}

    async def resource(path, params):
        assert path.endswith("verses/by_chapter/1")
        assert params["mushaf"] == 19
        return {"verses": [{"verse_key": "1:1", "verse_number": 1, "words": [word]}]}

    monkeypatch.setattr(verse_study, "fetch", resource)
    with TestClient(app) as client:
        path = "/quran/reader-editions/1?ids=20"
        assert client.get(path).json()["words"] == {"1:1": [[10, "test", "meaning"]]}
        word["position"] = 2
        assert client.get(path).status_code == 502
