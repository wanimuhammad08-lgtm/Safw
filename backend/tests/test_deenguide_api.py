"""DeenGuide backend API tests."""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "http://127.0.0.1:8001").rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="session")
def http():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ── Health ──
def test_root_health(http):
    r = http.get(f"{API}/")
    assert r.status_code == 200
    data = r.json()
    assert data.get("status") == "ok"
    assert "DeenGuide" in data.get("name", "")


# ── Quran ──
def test_quran_surahs_list(http):
    r = http.get(f"{API}/quran/surahs", timeout=30)
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list)
    assert len(data) == 114
    first = data[0]
    assert first["number"] == 1
    assert "englishName" in first


def test_quran_surah_fatiha(http):
    r = http.get(f"{API}/quran/surah/1", timeout=30)
    assert r.status_code == 200
    data = r.json()
    assert data["number"] == 1
    assert data["numberOfAyahs"] == 7
    assert len(data["ayahs"]) == 7
    a = data["ayahs"][0]
    assert "arabic" in a and "translation" in a and "audio" in a
    assert a["audio"].endswith(".mp3")


def test_quran_search_mercy(http):
    r = http.get(f"{API}/quran/search", params={"q": "mercy"}, timeout=30)
    assert r.status_code == 200
    data = r.json()
    assert "matches" in data
    assert data["count"] >= 1


# ── Hadith ──
def test_hadith_collections(http):
    r = http.get(f"{API}/hadith/collections")
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list)
    assert len(data) == 18
    slugs = {c["slug"] for c in data}
    assert slugs == {"bukhari", "muslim", "abudawud", "tirmidhi", "nasai", "ibnmajah", "ahmad",
                     "adab", "shamail", "nawawi40", "riyadussalihin", "mishkat", "bulugh", "hisn",
                     "virtues", "thulathiyyat", "qudsi40", "shahwaliullah40"}
    assert all(c["source"] == "sunnah-api" for c in data)


def test_hadith_search_all(http):
    r = http.get(f"{API}/hadith/search")
    assert r.status_code == 200
    data = r.json()
    assert "results" in data and data["count"] >= 1


def test_hadith_search_by_query(http):
    r = http.get(f"{API}/hadith/search", params={"q": "intention"})
    assert r.status_code == 200
    data = r.json()
    # Famous bukhari #1 niyyah hadith should surface
    assert data["count"] >= 1


def test_hadith_search_filter_collection(http):
    r = http.get(f"{API}/hadith/search", params={"collection": "bukhari"})
    assert r.status_code == 200
    data = r.json()
    assert all(h["collection"] == "bukhari" for h in data["results"])


def test_hadith_search_filter_authenticity(http):
    r = http.get(f"{API}/hadith/search", params={"authenticity": "Sahih"})
    assert r.status_code == 200
    data = r.json()
    assert all(h["authenticity"].lower() == "sahih" for h in data["results"])


def test_hadith_search_combined_filters(http):
    r = http.get(f"{API}/hadith/search", params={"q": "mercy", "collection": "bukhari", "authenticity": "Sahih"})
    assert r.status_code == 200
    data = r.json()
    for h in data["results"]:
        assert h["collection"] == "bukhari"
        assert h["authenticity"].lower() == "sahih"


# ── Duas ──
def test_duas_categories(http):
    r = http.get(f"{API}/duas/categories")
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list)
    assert len({item["id"] for item in data}) == len(data) == 14
    assert all(item["title"] and item["topic_count"] > 0 for item in data)


def test_duas_filtered_daily(http):
    category = http.get(f"{API}/duas/category/morning-evening", timeout=20)
    assert category.status_code == 200
    topics = category.json()["topics"]
    assert topics
    for topic in topics:
        response = http.get(f"{API}/duas/topic/{topic['id']}", timeout=20)
        assert response.status_code == 200
        rows = response.json()["duas"]
        assert len(rows) == topic["dua_count"] > 0
        assert all(d["category_id"] == "morning-evening" for d in rows)


def test_dua_detail_ok(http):
    topic = http.get(f"{API}/duas/topic/words_of_remembrance_for_morning_and_evening", timeout=20)
    assert topic.status_code == 200
    item = topic.json()["duas"][0]
    detail = http.get(f"{API}/duas/{item['id']}", timeout=20)
    assert detail.status_code == 200
    assert detail.json() == item
    assert item["grade"] in {"Sahih", "Hasan"} and item["grade_authority"]
    assert item["source_url"] and item["arabic"] and item["translation"]


def test_dua_detail_404(http):
    r = http.get(f"{API}/duas/does-not-exist-xyz")
    assert r.status_code == 404


# ── AI (slow) ──
@pytest.mark.parametrize("mode", ["simple", "deep"])
def test_ai_ask_modes(http, mode):
    payload = {"question": "What is the importance of prayer (salah) in Islam?", "mode": mode}
    r = http.post(f"{API}/ai/ask", json=payload, timeout=120)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["answer"]
    assert data["explanation"]
    assert "quran_refs" in data
    assert "hadith_refs" in data
    assert "created_at" in data
    assert data["id"]
