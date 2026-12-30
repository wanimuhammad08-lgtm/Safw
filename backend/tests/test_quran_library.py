import asyncio
import io
import json
import sqlite3

import pytest
from fastapi import HTTPException

from services import quran_library as lib


def test_phrase_search_orders_matches_and_omits_footnote_markers(tmp_path,monkeypatch):
    core, eng = tmp_path/"core.db", tmp_path/"en.db"
    monkeypatch.setattr(lib, "_KEYS", tuple(f"2:{i}" for i in range(1,15)))
    for path in (core,eng):
        with sqlite3.connect(path) as db:
            db.executescript("create table verses(id,s,n,body);create table words(id,ref,pos,form);")
            for i in range(1,15):
                body="fixture" if path==core else "one<sup>1</sup>, two"
                db.execute("insert into verses values (?,2,?,?)",(i,i,body))
                db.execute("insert into words values (?,?,1,'وَاحِد')",(i,f"2:{i}"))
    assert lib.phrase_matches((core,None),"واحد",2)["items"][0]["key"]=="2:13"
    assert lib.phrase_matches((core,eng),"one two",1)["total"]==14
    assert lib.phrase_matches((core,eng),"one t",1)["total"]==0
    assert lib.phrase_matches((core,eng),"one two",1)["items"][0]["translation"]=="one, two"
    assert len(lib.practice_words(core,2,1,10)["words"])==10
    with sqlite3.connect(core) as db:
        db.execute("update words set pos=2 where id=1")
    with pytest.raises(ValueError):
        lib.practice_words(core,2,1,1)


def test_recitation_limits_and_empty_or_mixed_transcripts():
    for s,first,last in [(1,0,3),(2,1,11),(1,1,8),(115,1,2),(2,5,4)]:
        with pytest.raises(HTTPException) as err:
            asyncio.run(lib.recitation_words(s,first,last))
        assert err.value.status_code==422
    for phrase in (" !!! ", "123", "text كلمة"):
        with pytest.raises(HTTPException) as err:
            asyncio.run(lib.find_passages(lib.PhraseQuery(phrase=phrase),lib.Response()))
        assert err.value.status_code==422


def test_passage_search_matches_spoken_english_without_changing_arabic():
    token = lib.passage_tokens
    assert token("in the name of Allah.") == token("In the name of Allāh,")
    assert token("Ādam") == token("A\u0304dam") == token("adam")
    assert token("ؤ ئ") != token("و ي")


def test_integrity_rejects_empty_wrong_or_mispositioned_records(tmp_path):
    for i, record in enumerate([{}, {"record_type":"verse","verse_key":"1:2","id":1},
                                  {"record_type":"word","char_type_name":"word","verse_key":"1:1",
                                   "position":1,"text_imlaei":"sample","location":"1:1:2"}]):
        payload = {"resource_group":"quran_core","resource_id":1,"schema_version":1,
                   "sync_sequence":1,"records":[record]}
        with pytest.raises(ValueError):
            lib.build("quran_core",tmp_path / f"{i}.db",io.BytesIO(json.dumps(payload).encode()))


def test_dictionary_requires_unambiguous_id_key_and_position(tmp_path):
    paths = [tmp_path / f"{i}.db" for i in range(2)]
    with sqlite3.connect(paths[0]) as db:
        db.executescript("""
            create table words(id,ref,pos,form,bare);
            create table verses(s,n,body);
            insert into words values (1,'1:1',1,'a','a'),(2,'1:1',2,'a','a'),(3,'1:1',3,'a','a');
            insert into verses values (1,1,'fixture');
        """)
    with sqlite3.connect(paths[1]) as db:
        db.executescript("""
            create table glosses(id,ref,pos,body);
            insert into glosses values (1,'1:1',1,'match'),(2,'1:1',1,'wrong position'),
            (2,'1:2',2,'wrong verse'),(8,'1:1',2,'wrong id'),(3,'1:1',3,'one'),(3,'1:1',3,'two');
        """)
    data = lib.lookup(paths,"","1:1",1,True,1)
    assert [r["meaning"] for r in data["items"]] == ["match",None,None]
    assert lib.lookup(paths,"a",None,0,False,2)["items"] == []
    with pytest.raises(HTTPException) as error:
        lib.lookup(paths,"","1:1",4,True,1)
    assert error.value.status_code == 404


def test_topic_and_pair_require_verified_group(monkeypatch):
    spans = [{"verse_key_from":"2:35","verse_key_to":"2:35"}]
    async def fetch(*args):
        return {"relation":{"id":1,"source":{"name":"fixture"},"name":"fixture"},
                "sub_relations":[{"id":8,"name":"group","verses":spans}],"pagination":{}}
    monkeypatch.setattr(lib,"fetch",fetch)
    assert asyncio.run(lib.topic_detail(1,1))["items"][0]["spans"] == [["2:35","2:35"]]
    with pytest.raises(HTTPException) as error:
        asyncio.run(lib.similar(1))
    assert error.value.status_code == 404
    with pytest.raises(HTTPException):
        asyncio.run(lib.topic_detail(2,1))
    spans[0]["verse_key_to"]="2:287"
    with pytest.raises(HTTPException):
        asyncio.run(lib.topic_detail(1,1))


def test_invalid_references_never_request_a_snapshot():
    for task in (lib.chapter(0),lib.chapter(115),lib.dictionary("","2:287:1",True,1),lib.similar(0),
                 lib.batch("1,1"),lib.batch("1,abc"),lib.batch("0"),lib.batch("1,2,3,4,5,6,7,8,9,10,11")):
        with pytest.raises(HTTPException):
            asyncio.run(task)
    assert lib.simple("بِـ")=="ب"
