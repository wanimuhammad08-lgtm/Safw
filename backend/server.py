from fastapi import Depends, FastAPI, APIRouter, HTTPException, Query
from dotenv import load_dotenv # Triggering reload for new dua data
from core.web import configure_cors
import os
import json
import logging
import uuid
import re
import asyncio
from pathlib import Path
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone
from pydantic import BaseModel, Field
import requests

from groq import Groq
from google import genai as google_genai

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

from routes.hadith import router as hadith_router
from routes.duas import router as dua_router
from services.dua_service import dua_service
from services.answer_sources import answer_sources, evidence_context, retrieve_hadiths_v2


from services.verse_notes import router as notes_router
from services.verse_study import router as study_router
from services.qa_history import history_owner, router as history_router, save_answer

from services.sunnah_index import db as source_database

from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

# ── App ───────────────────────────────────────────────────────────────────────
limiter = Limiter(key_func=get_remote_address, default_limits=["100/minute"])
app = FastAPI(title="DeenGuide API")

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

# CORS MUST be the last middleware added to be the outermost layer
configure_cors(app)

api = APIRouter(prefix="/api")

GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "")
groq_client = Groq(api_key=GROQ_API_KEY) if GROQ_API_KEY else None

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
if GEMINI_API_KEY:
    _gemini_client = google_genai.Client(api_key=GEMINI_API_KEY)
    logging.info("Gemini client initialized with API key")
else:
    _gemini_client = None
    logging.warning("GEMINI_API_KEY not set — Gemini fallback disabled")

def _call_gemini(prompt: str) -> str:
    """Call Gemini 2.5 Flash with guaranteed JSON output."""
    response = _gemini_client.models.generate_content(
        model="models/gemini-2.5-flash",
        contents=prompt,
        config={
            "temperature": 0.2,
            "max_output_tokens": 4000,
            "response_mime_type": "application/json",
        },
    )
    return response.text

def _call_gemini_fallback(prompt: str) -> str:
    """Call Gemini 3.6 Flash as secondary fallback with guaranteed JSON output."""
    response = _gemini_client.models.generate_content(
        model="models/gemini-3.6-flash",
        contents=prompt,
        config={
            "temperature": 0.2,
            "max_output_tokens": 4000,
            "response_mime_type": "application/json",
        },
    )
    return response.text
ALQURAN_BASE = "https://api.alquran.cloud/v1"
HADITH_CDN = "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions"
TAFSIR_CDN = "https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir"

# Cache for surah list (in-memory with TTL — never fetches twice in same session)
import time as _time
_surah_cache: Dict[str, Any] = {}
_surah_cache_ts: float = 0.0
_SURAH_CACHE_TTL = 86400  # 24 hours

# ── Reciters ─────────────────────────────────────────────────────────────────
RECITERS = [
    {"id": "ar.alafasy", "name": "Mishary Rashid Alafasy", "bitrate": 128},
    {"id": "ar.abdulbasitmurattal", "name": "Abdul Basit (Murattal)", "bitrate": 64},
    {"id": "ar.abdurrahmaansudais", "name": "Abdurrahmaan As-Sudais", "bitrate": 64},
    {"id": "ar.mahermuaiqly", "name": "Maher Al Muaiqly", "bitrate": 128},
    {"id": "ar.minshawi", "name": "Mohamed Siddiq El-Minshawi", "bitrate": 128},
    {"id": "ar.husary", "name": "Mahmoud Khalil Al-Husary", "bitrate": 128},
    {"id": "ar.shaatree", "name": "Abu Bakr Ash-Shaatree", "bitrate": 128},
    {"id": "ar.hudhaify", "name": "Ali Hudhaify", "bitrate": 128},
]
RECITER_IDS = {r["id"] for r in RECITERS}

# ── Translation Editions (Authentic scholars only) ───────────────────────────
# Grouped by language; each edition is backed by alquran.cloud.
# `audio_base` (optional) is a URL prefix used to construct per-ayah translation
# audio URLs as `{audio_base}/{SSS}{AAA}.mp3` (e.g., 002001.mp3). When absent
# the frontend falls back to browser TTS.
TRANSLATION_EDITIONS = [
    # English — widely accepted scholarly translations
    {"id": "en.sahih", "language": "English", "language_code": "en", "scholar": "Saheeh International", "note": "Widely accepted, accurate modern English", "audio_base": "https://everyayah.com/data/English/Sahih_Intnl_Ibrahim_Walk_192kbps", "audio_reciter": "Ibrahim Walk"},
    {"id": "en.pickthall", "language": "English", "language_code": "en", "scholar": "Marmaduke Pickthall", "note": "Classical literary style"},
    {"id": "en.yusufali", "language": "English", "language_code": "en", "scholar": "Abdullah Yusuf Ali", "note": "With commentary notes"},
    {"id": "en.hilali", "language": "English", "language_code": "en", "scholar": "Hilali & Muhsin Khan", "note": "Approved by Saudi authorities"},
    {"id": "en.arberry", "language": "English", "language_code": "en", "scholar": "A. J. Arberry", "note": "Literary English"},
    {"id": "en.maududi", "language": "English", "language_code": "en", "scholar": "Abul A'la Maududi (Tafhim-ul-Quran)", "note": "English Tafheem"},
    {"id": "en.wahiduddin", "language": "English", "language_code": "en", "scholar": "Maulana Wahiduddin Khan", "note": "Modern accessible English"},
    {"id": "en.asad", "language": "English", "language_code": "en", "scholar": "Muhammad Asad", "note": "The Message of the Qur'an"},
    {"id": "en.mubarakpuri", "language": "English", "language_code": "en", "scholar": "Safi-ur-Rahman al-Mubarakpuri", "note": "Author of The Sealed Nectar"},
    {"id": "en.ahmedali", "language": "English", "language_code": "en", "scholar": "Ahmed Ali", "note": "Literary English"},
    {"id": "en.qarai", "language": "English", "language_code": "en", "scholar": "Ali Quli Qarai", "note": "Phrase-by-phrase English"},
    # Urdu
    {"id": "ur.jalandhry", "language": "Urdu", "language_code": "ur", "scholar": "Fateh Muhammad Jalandhry", "note": "Classical Urdu", "audio_base": "https://everyayah.com/data/translations/urdu_shamshad_ali_khan_46kbps", "audio_reciter": "Shamshad Ali Khan"},
    {"id": "ur.junagarhi", "language": "Urdu", "language_code": "ur", "scholar": "Muhammad Junagarhi", "note": "Simple contemporary Urdu", "audio_base": "https://everyayah.com/data/translations/urdu_shamshad_ali_khan_46kbps", "audio_reciter": "Shamshad Ali Khan"},
    {"id": "ur.maududi", "language": "Urdu", "language_code": "ur", "scholar": "Abul A'la Maududi (Tafheem-ul-Quran)", "note": "Tafheem-ul-Quran", "audio_base": "https://everyayah.com/data/translations/urdu_farhat_hashmi", "audio_reciter": "Dr. Farhat Hashmi (generic)"},
    {"id": "ur.qadri", "language": "Urdu", "language_code": "ur", "scholar": "Dr. Tahir-ul-Qadri (Irfan-ul-Quran)", "note": "Contemporary eloquent Urdu", "audio_base": "https://everyayah.com/data/translations/urdu_farhat_hashmi", "audio_reciter": "Dr. Farhat Hashmi (generic)"},
    {"id": "ur.kanzuliman", "language": "Urdu", "language_code": "ur", "scholar": "Ahmed Raza Khan (Kanz-ul-Iman)", "note": "Barelvi tradition", "audio_base": "https://everyayah.com/data/translations/urdu_farhat_hashmi", "audio_reciter": "Dr. Farhat Hashmi (generic)"},
    {"id": "ur.ahmedali", "language": "Urdu", "language_code": "ur", "scholar": "Ahmed Ali", "note": "Literary Urdu", "audio_base": "https://everyayah.com/data/translations/urdu_farhat_hashmi", "audio_reciter": "Dr. Farhat Hashmi (generic)"},
    {"id": "ur.jawadi", "language": "Urdu", "language_code": "ur", "scholar": "Syed Zeeshan Haider Jawadi", "note": "Shia academic translation"},
    {"id": "ur.najafi", "language": "Urdu", "language_code": "ur", "scholar": "Muhammad Hussain Najafi", "note": "Detailed Urdu translation"},
    # Arabic tafsir-style simplified translation
    {"id": "ar.muyassar", "language": "Arabic", "language_code": "ar", "scholar": "Tafsir Al-Muyassar", "note": "Simple Arabic paraphrase"},
    {"id": "ar.jalalayn", "language": "Arabic", "language_code": "ar", "scholar": "Tafsir Al-Jalalayn (Arabic)", "note": "Classical concise tafsir in Arabic"},
    # Hindi
    {"id": "hi.hindi", "language": "Hindi", "language_code": "hi", "scholar": "Suhel Farooq Khan & Saifur Rahman Nadwi", "note": "Reference Hindi translation"},
    {"id": "hi.farooq", "language": "Hindi", "language_code": "hi", "scholar": "Muhammad Farooq Khan & Muhammad Ahmed", "note": "Alternative Hindi translation"},
    # Pashto
    {"id": "ps.abdulwali", "language": "Pashto", "language_code": "ps", "scholar": "Abdul Wali Khan", "note": "Reference Pashto translation"},
    # Sindhi
    {"id": "sd.amroti", "language": "Sindhi", "language_code": "sd", "scholar": "Taj Mehmood Amroti", "note": "Reference Sindhi translation"},
    # Indonesian
    {"id": "id.indonesian", "language": "Indonesian", "language_code": "id", "scholar": "Indonesian Ministry of Religious Affairs", "note": "Official government edition"},
    {"id": "id.muntakhab", "language": "Indonesian", "language_code": "id", "scholar": "Muhammad Quraish Shihab — Al-Muntakhab", "note": "Contemporary Indonesian"},
    # Bengali
    {"id": "bn.bengali", "language": "Bengali", "language_code": "bn", "scholar": "Muhiuddin Khan", "note": "Widely used in Bangladesh"},
    {"id": "bn.hoque", "language": "Bengali", "language_code": "bn", "scholar": "Zohurul Hoque", "note": "Alternative Bengali translation"},
    # Turkish
    {"id": "tr.diyanet", "language": "Turkish", "language_code": "tr", "scholar": "Diyanet İşleri", "note": "Official Turkish state edition"},
    {"id": "tr.vakfi", "language": "Turkish", "language_code": "tr", "scholar": "Diyanet Vakfı", "note": "Turkish religious foundation"},
    {"id": "tr.yazir", "language": "Turkish", "language_code": "tr", "scholar": "Elmalılı Hamdi Yazır", "note": "Classical Turkish tafsir"},
    {"id": "tr.yildirim", "language": "Turkish", "language_code": "tr", "scholar": "Suat Yıldırım", "note": "Contemporary Turkish"},
    # French
    {"id": "fr.hamidullah", "language": "French", "language_code": "fr", "scholar": "Muhammad Hamidullah", "note": "Reference French translation"},
    # Russian
    {"id": "ru.kuliev", "language": "Russian", "language_code": "ru", "scholar": "Elmir Kuliev", "note": "Reference Russian translation"},
    # Spanish
    {"id": "es.cortes", "language": "Spanish", "language_code": "es", "scholar": "Julio Cortés", "note": "Reference Spanish translation"},
    {"id": "es.garcia", "language": "Spanish", "language_code": "es", "scholar": "Isa Garcia", "note": "Modern Spanish translation"},
    # Persian / Farsi
    {"id": "fa.fooladvand", "language": "Persian", "language_code": "fa", "scholar": "Mohammad Mahdi Fooladvand", "note": "Reference Persian translation", "audio_base": "https://everyayah.com/data/translations/Fooladvand_Hedayatfar_40Kbps", "audio_reciter": "Hedayatfar"},
    {"id": "fa.makarem", "language": "Persian", "language_code": "fa", "scholar": "Naser Makarem Shirazi", "note": "Contemporary Persian"},
    {"id": "fa.ansarian", "language": "Persian", "language_code": "fa", "scholar": "Hussain Ansarian", "note": "Modern Persian translation"},
    # German
    {"id": "de.bubenheim", "language": "German", "language_code": "de", "scholar": "A.S.F. Bubenheim & N. Elyas", "note": "Reference German translation"},
    {"id": "de.aburida", "language": "German", "language_code": "de", "scholar": "Abu Rida Muhammad ibn Ahmad", "note": "Alternative German"},
    # Tamil
    {"id": "ta.tamil", "language": "Tamil", "language_code": "ta", "scholar": "Jan Turst Foundation", "note": "Reference Tamil translation"},
    # Malayalam
    {"id": "ml.abdulhameed", "language": "Malayalam", "language_code": "ml", "scholar": "Abdul Hameed & Parappoor", "note": "Reference Malayalam translation"},
    # Swahili
    {"id": "sw.barwani", "language": "Swahili", "language_code": "sw", "scholar": "Ali Muhsin Al-Barwani", "note": "Reference Swahili translation"},
    # Chinese
    {"id": "zh.jian", "language": "Chinese", "language_code": "zh", "scholar": "Ma Jian", "note": "Reference Chinese translation"},
    # Kurdish
    {"id": "ku.asan", "language": "Kurdish", "language_code": "ku", "scholar": "Burhan Muhammad-Amin", "note": "Tefsiri Asan"},
]

# ── Tafsir Editions (Authentic scholarly tafsirs) ────────────────────────────
# Two backends are supported:
#   source="spa5k"   → fetched from spa5k/tafsir_api repo via jsdelivr
#   source="quran_com" → fetched from api.quran.com/api/v4/tafsirs/{rid}/by_ayah/{s}:{a}
# quran_com extras include Tafheem (Maududi), Ma'arif (Mufti Shafi Usmani),
# Fi Zilal (Syed Qutb), Bayan ul Quran (Dr. Israr Ahmad), Tazkir ul Quran
# (Wahiduddin Khan) — real authentic scholar texts.
TAFSIR_EDITIONS = [
    # === ARABIC ===
    {"id": "ar-tafsir-ibn-kathir", "language": "Arabic", "language_code": "ar", "scholar": "Ibn Kathir", "note": "Classical Sunni tafsir", "source": "spa5k"},
    {"id": "ar-tafsir-al-tabari", "language": "Arabic", "language_code": "ar", "scholar": "At-Tabari (Jami` al-Bayan)", "note": "Earliest major tafsir", "source": "spa5k"},
    {"id": "ar-tafseer-al-qurtubi", "language": "Arabic", "language_code": "ar", "scholar": "Al-Qurtubi", "note": "Comprehensive fiqh-focused tafsir", "source": "spa5k"},
    {"id": "ar-tafsir-al-baghawi", "language": "Arabic", "language_code": "ar", "scholar": "Al-Baghawi (Ma`alim at-Tanzil)", "note": "Classical tafsir", "source": "spa5k"},
    {"id": "ar-tafseer-al-saddi", "language": "Arabic", "language_code": "ar", "scholar": "As-Sa`di", "note": "Taysir al-Karim ar-Rahman", "source": "spa5k"},
    {"id": "ar-tafsir-muyassar", "language": "Arabic", "language_code": "ar", "scholar": "Tafsir al-Muyassar", "note": "Concise simple Arabic", "source": "spa5k"},
    {"id": "qc-ar-al-wasit", "language": "Arabic", "language_code": "ar", "scholar": "Tantawi — Al-Wasit", "note": "Contemporary Arabic tafsir", "source": "quran_com", "resource_id": 93},

    # === ENGLISH ===
    {"id": "en-tafisr-ibn-kathir", "language": "English", "language_code": "en", "scholar": "Ibn Kathir (English — Abridged)", "note": "Abridged classical tafsir", "source": "spa5k"},
    {"id": "en-tafsir-maarif-ul-quran", "language": "English", "language_code": "en", "scholar": "Mufti Muhammad Shafi Usmani — Ma'arif-ul-Qur'an", "note": "Deobandi comprehensive tafsir", "source": "spa5k"},
    {"id": "en-tafsir-ibn-abbas", "language": "English", "language_code": "en", "scholar": "Tanwir al-Miqbas (Ibn Abbas)", "note": "Short classical tafsir", "source": "spa5k"},
    {"id": "en-al-jalalayn", "language": "English", "language_code": "en", "scholar": "Al-Jalalayn (English)", "note": "Concise classical tafsir", "source": "spa5k"},
    {"id": "qc-en-tazkirul-quran", "language": "English", "language_code": "en", "scholar": "Maulana Wahiduddin Khan — Tazkirul Quran", "note": "Modern English tafsir", "source": "quran_com", "resource_id": 817},

    # === URDU ===
    {"id": "qc-ur-ibn-kathir", "language": "Urdu", "language_code": "ur", "scholar": "Ibn Kathir — Urdu", "note": "Urdu rendering of classical tafsir", "source": "quran_com", "resource_id": 160},
    {"id": "ur-tafsir-bayan-ul-quran", "language": "Urdu", "language_code": "ur", "scholar": "Dr. Israr Ahmad — Bayan-ul-Quran", "note": "Contemporary Urdu tafsir", "source": "spa5k"},
    {"id": "qc-ur-fi-zilal", "language": "Urdu", "language_code": "ur", "scholar": "Sayyid Qutb — Fi Zilal al-Qur'an (Urdu)", "note": "In the Shade of the Qur'an", "source": "quran_com", "resource_id": 157},
    {"id": "qc-ur-tazkir-ul-quran", "language": "Urdu", "language_code": "ur", "scholar": "Maulana Wahiduddin Khan — Tazkir-ul-Quran (Urdu)", "note": "Modern Urdu tafsir", "source": "quran_com", "resource_id": 818},
    {"id": "ur-tafseer-ibn-e-kaseer", "language": "Urdu", "language_code": "ur", "scholar": "Ibn Kathir (Urdu — alt)", "note": "Alternative Urdu rendering", "source": "spa5k"},
    {"id": "ur-tazkirul-quran", "language": "Urdu", "language_code": "ur", "scholar": "Tazkir-ul-Quran (spa5k)", "note": "Alternative source", "source": "spa5k"},

    # === BENGALI ===
    {"id": "bn-tafseer-ibn-e-kaseer", "language": "Bengali", "language_code": "bn", "scholar": "Ibn Kathir (Bengali)", "note": "Bengali translation", "source": "spa5k"},
    {"id": "bn-tafsir-ahsanul-bayaan", "language": "Bengali", "language_code": "bn", "scholar": "Ahsanul Bayaan", "note": "Modern Bengali tafsir", "source": "spa5k"},
    {"id": "bn-tafsir-abu-bakr-zakaria", "language": "Bengali", "language_code": "bn", "scholar": "Dr. Abu Bakr Zakaria", "note": "Contemporary Salafi tafsir", "source": "spa5k"},
    {"id": "qc-bn-fathul-majid", "language": "Bengali", "language_code": "bn", "scholar": "AbdulRahman al-Alshaikh — Fathul Majid", "note": "Classical Bengali tafsir", "source": "quran_com", "resource_id": 381},

    # === RUSSIAN / KURDISH ===
    {"id": "ru-tafseer-al-saddi", "language": "Russian", "language_code": "ru", "scholar": "As-Sa`di (Russian)", "note": "Taysir — Russian edition", "source": "spa5k"},
    {"id": "kurd-tafsir-rebar", "language": "Kurdish", "language_code": "ku", "scholar": "Rebar Kurdish Tafsir", "note": "Kurdish translation", "source": "spa5k"},
]

# Map for fast lookup
_TAFSIR_BY_ID = {e["id"]: e for e in TAFSIR_EDITIONS}

# Bismillah prefix regex — matches common Arabic unicode variants (alef wasla ٱ vs ا,
# with or without diacritics/spaces). Used to strip duplicate from ayah 1.
import re as _re
_BISMILLAH_RE = _re.compile(
    r"^[\ufeff\s]*"
    r"ب[\u064B-\u065F\u0670]*س[\u064B-\u065F\u0670]*م[\u064B-\u065F\u0670]*"
    r"\s*[ا\u0671][\u064B-\u065F\u0670]*ل[\u064B-\u065F\u0670]*ل[\u064B-\u065F\u0670]*ه[\u064B-\u065F\u0670]*"
    r"\s*[ا\u0671][\u064B-\u065F\u0670]*ل[\u064B-\u065F\u0670]*ر[\u064B-\u065F\u0670]*ح[\u064B-\u065F\u0670]*م[\u064B-\u065F\u0670]*ن[\u064B-\u065F\u0670]*"
    r"\s*[ا\u0671][\u064B-\u065F\u0670]*ل[\u064B-\u065F\u0670]*ر[\u064B-\u065F\u0670]*ح[\u064B-\u065F\u0670]*ي[\u064B-\u065F\u0670]*م[\u064B-\u065F\u0670]*"
    r"[\s\u200f\u200e]*"
)


def strip_bismillah_prefix(text: str) -> str:
    """Remove leading Bismillah from an ayah text (used for surahs != 1, 9)."""
    if not text:
        return text
    return _BISMILLAH_RE.sub("", text).lstrip()


# ── Models ────────────────────────────────────────────────────────────────────
class AskRequest(BaseModel):
    question: str
    mode: str = "deep"  # "simple" | "deep"
    session_id: Optional[str] = Field(None, max_length=128)
    conversation_history: Optional[List[Dict[str, str]]] = Field(None, max_length=24)  # [{"role": "user"|"assistant", "content": "..."}]


class QuranRef(BaseModel):
    edition: Optional[str] = None
    surah: int
    surah_name: str
    ayah: int
    arabic: str
    translation: str


class HadithRef(BaseModel):
    source_url: Optional[str] = None
    grade_authority: Optional[str] = None
    collection: str
    number: str
    standard_number: Optional[str] = None
    narrator: Optional[str] = None
    arabic: Optional[str] = None
    english: str
    authenticity: str


class AskResponse(BaseModel):
    history_saved: bool = False
    id: str
    question: str
    answer: str
    detailed_answer: Optional[str] = None
    explanation: str
    quran_refs: List[QuranRef] = []
    hadith_refs: List[HadithRef] = []
    notice: Optional[str] = None
    related_duas: List[str] = []
    evidence_type: Optional[str] = None  # "Direct Text Evidence" | "Derived from Principles"
    scholarly_notes: Optional[str] = None
    conclusion: Optional[str] = None
    created_at: str


# ── Helpers ───────────────────────────────────────────────────────────────────
def fetch_alquran(path: str, params: dict | None = None) -> dict:
    url = f"{ALQURAN_BASE}{path}"
    r = requests.get(url, params=params, timeout=15)
    r.raise_for_status()
    return r.json()


def keyword_score(text: str, keywords: List[str]) -> int:
    t = text.lower()
    return sum(1 for k in keywords if k.lower() in t)


SYNONYMS = {
    "salah": ["prayer", "salat", "pray"],
    "salat": ["prayer", "salah"],
    "prayer": ["salah", "salat"],
    "wudu": ["ablution"],
    "ablution": ["wudu"],
    "sawm": ["fasting", "fast", "siyam"],
    "siyam": ["fasting", "sawm"],
    "fasting": ["sawm", "siyam"],
    "zakat": ["alms", "charity"],
    "sadaqah": ["charity", "alms"],
    "hajj": ["pilgrimage"],
    "umrah": ["pilgrimage"],
    "shirk": ["polytheism", "associating partners"],
    "tawhid": ["monotheism", "oneness"],
    "iman": ["faith", "belief"],
    "kufr": ["disbelief"],
    "gheebah": ["backbiting", "slander"],
    "ghibah": ["backbiting", "slander"],
    "backbiting": ["gheebah", "ghibah", "slander"],
    "slander": ["backbiting", "gheebah"],
    "riba": ["usury", "interest"],
    "usury": ["riba", "interest"],
    "qiyamah": ["resurrection", "judgment day", "last day"],
    "akhirah": ["hereafter", "afterlife"],
    "jannah": ["paradise", "heaven"],
    "jahannam": ["hell", "hellfire", "fire"],
    "hell": ["jahannam", "hellfire", "fire"],
    "fire": ["hell", "jahannam", "hellfire"],
    "rasul": ["messenger", "prophet", "apostle"],
    "nabi": ["prophet", "messenger", "apostle"],
    "prophet": ["rasul", "nabi", "messenger", "apostle"],
    "messenger": ["rasul", "nabi", "prophet", "apostle"],
    "apostle": ["messenger", "prophet"],
    "halal": ["lawful", "permitted"],
    "haram": ["forbidden", "prohibited"],
    "rizq": ["sustenance", "provision"],
    "tahajjud": ["night prayer", "qiyam"],
    "qiyam": ["tahajjud", "night prayer"],
    "dhikr": ["remembrance"],
    "tawbah": ["repentance"],
    "istighfar": ["forgiveness"],
    "neighbor": ["neighbour"],
    "neighbour": ["neighbor"],
    "parents": ["mother", "father"],
    "mother": ["parents"],
    "father": ["parents"],
    "music": ["singing", "instruments"],
    "alcohol": ["khamr", "wine", "intoxicant"],
    "khamr": ["alcohol", "wine", "intoxicant"],
    "marriage": ["nikah", "spouse", "wife", "husband"],
    "nikah": ["marriage"],
    "divorce": ["talaq"],
    "talaq": ["divorce"],
}


def extract_keywords(question: str) -> List[str]:
    stop = set("the a an is are was were be been being of on in to for with about and or but if as by at it this that those these who whom whose what which when where why how do does did can could should would shall will may might must i you he she we they him her us them my your his her our their".split())
    # Normalize words: lowercase, remove non-alpha, strip trailing possessive 's
    words = [w[:-2] if w.endswith("'s") else w for w in re.findall(r"[a-zA-Z']+", question.lower())]
    # Also include the raw forms for robustness
    raw_words = re.findall(r"[a-zA-Z']+", question.lower())
    
    base = [w for w in (words + raw_words) if w not in stop and len(w) > 2]
    expanded = set(base)
    for w in base:
        for syn in SYNONYMS.get(w, []):
            expanded.add(syn)
    return list(expanded)


def retrieve_duas(question: str, limit: int = 3) -> List[Dict[str, Any]]:
    keywords = extract_keywords(question)
    if not keywords:
        return []
    scored = []
    # Use the live verified duas from dua_service
    for dua in dua_service.duas.values():
        topic = dua_service.topics.get(dua["topic_id"])
        topic_title = topic["title"] if topic else ""
        # Search in title and translation
        haystack = f"{topic_title} {dua['translation']}".lower()
        score = keyword_score(haystack, keywords)
        if score > 0:
            d_copy = dict(dua)
            d_copy["title"] = topic_title
            scored.append((score, d_copy))
    scored.sort(key=lambda x: -x[0])
    return [d for _, d in scored[:limit]]


SYSTEM_PROMPT = """You are Safw, an AI guide to verified Islamic sources. Be empathetic, state uncertainty and refer personal rulings to a qualified scholar.
Use only the supplied Hadith identifiers. When evidence is absent, say so and leave the reference lists empty.
Keep Arabic, verbatim quotations, numbering and grades out of generated prose. The application retrieves them from the source.
Present differences among the four Sunni schools neutrally when supported by the evidence.

RESPONSE STRUCTURE (MANDATORY — follow this EXACT order for EVERY answer):
Your `detailed_answer` field MUST follow this 10-section hierarchy IN ORDER. Use markdown with REAL newlines (\\n).

SECTION 1: SALAM
- Always start with: "Assalamu Alaikum 🤲"
- Single line only. Must ALWAYS appear.

SECTION 2: INTRODUCTION / DEFINITION
- 2-4 short lines maximum
- Simple, beginner-friendly explanation of the topic
- No repetition, no long paragraphs

SECTION 3: IMPORTANCE & VIRTUES
- Header: "## Importance & Virtues"
- 2-5 concise bullet points about spiritual value, wisdom, practical importance
- Example: "- Strengthens connection with Allah\\n- Brings peace and sincerity\\n- Encouraged by the Prophet ﷺ regularly"

SECTION 4: Supply evidence identifiers separately in the JSON fields.

SECTION 5: KEY RULINGS
- Header: "## Key Rulings"
- 2-5 important rulings as bullet points
- Each ruling: one concise line with the ruling and brief explanation
- Example: "- **Best Time**: Last third of the night\\n- **Minimum**: 2 rak'ah\\n- **Maximum**: No fixed limit, but 8-12 is common"

SECTION 6: STEP-BY-STEP GUIDE (for how-to questions)
- Header: "## Step-by-Step Guide"
- Sequential numbered steps (1. 2. 3. etc.)
- One clear action per step, beginner-friendly
- Each step: "1. **Title** — Brief explanation"
- Example: "1. **Make Wudu** — Perform ablution calmly before prayer\\n2. **Pray 2 Rak'ah** — Make intention for Tahajjud, recite Al-Fatiha + another surah"

SECTION 7: COMMON MISTAKES
- Header: "## Common Mistakes"
- 2-4 brief bullet points correcting misconceptions
- Avoid harsh wording, avoid debate tone
- Example: "- Thinking Tahajjud requires sleeping first (it doesn't)\\n- Praying too fast without khushu"

DO NOT include sections 8, 9, or 10 in the detailed_answer field. Those are handled by separate JSON fields (scholarly_notes and conclusion). End the detailed_answer after Common Mistakes.

FORMATTING RULES:
- Use actual newline characters (\\n) in the JSON string. NEVER put headers inline.
- Use ## for section headers, ALWAYS on their OWN LINE with a blank line before.
- Use **bold** for key Islamic terms.
- Each numbered step and bullet point MUST be on its OWN LINE.
- Total words in detailed_answer: 250-450 for step-by-step guides, 150-300 for rulings/opinions.

CORE RULES:
1. Grounding: Anchor all responses strictly in the Qur'an and authentic Sunnah.
2. Select at most two directly relevant Hadith identifiers from the supplied library. Never invent a number.
3. Provide only surah and ayah numbers for directly relevant Quran references you can identify.
4. Only include scholarly notes when supported by recognized evidence.
5. Conclusion: Maximum 2-3 short sentences. Calm reflective ending. End with a short dua like "May Allah grant us sincerity. Ameen."

ALWAYS respond with ONLY this JSON (no markdown fences, no extra text):
{
  "answer": "<brief direct answer>",
  "explanation": "<plain language explanation>",
  "detailed_answer": "<Markdown answer following the 10-section structure above with REAL \\n newlines>",
  "quran_refs": [{"surah": <int>, "ayah": <int>}],
  "custom_hadiths": [{"collection": "<provided slug>", "number": "<exact provided number including suffix>"}],
  "scholarly_notes": "<ONE paragraph: how the 4 madhahib/scholars view this. Mention An-Nawawi, Ibn Taymiyyah, Ibn Baz, etc. Calm neutral scholarly tone. No comparison cards.>",
  "conclusion": "<2-3 short sentences. Practical takeaway + short dua. Example: 'Tahajjud is among the most beloved voluntary prayers. Consistency matters more than quantity. May Allah accept our prayers and grant us sincerity. Ameen.' >",
  "evidence_type": "Direct Text Evidence",
  "related_duas": ["<dua title>"]
}
"""


async def generate_answer(question: str, mode: str, session_id: str, context: str, conversation_history: list = None) -> Dict[str, Any]:
    if not groq_client and not gemini_client:
        raise RuntimeError("No AI provider configured")

    depth_note = "Be thorough and scholarly." if mode == "deep" else "Be simple and beginner-friendly."

    user_text = f"""USER QUESTION: {question}

EXPLANATION DEPTH: {depth_note}

RELEVANT CONTEXT (use what fits, ignore the rest):
{context}

If no suitable source was found, explain the limitation without guessing.

Respond ONLY with the JSON object as instructed. No markdown fences."""

    # Build messages with conversation history for multi-turn context
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    if conversation_history:
        for turn in conversation_history[-6:]:
            if turn.get("role") in ("user", "assistant") and turn.get("content"):
                messages.append({"role": turn["role"], "content": turn["content"][:8000]})
    messages.append({"role": "user", "content": user_text})

    response_text = None

    # --- Try Gemini first (super fast and enforces strict JSON) ---
    if _gemini_client:
        gemini_prompt = f"{SYSTEM_PROMPT}\n\n{user_text}"
        for model_fn in [_call_gemini, _call_gemini_fallback]:
            try:
                response_text = await asyncio.to_thread(model_fn, gemini_prompt)
                logging.info("AI response received from Gemini")
                break
            except Exception as gemini_err:
                logging.warning("Gemini attempt failed (%s), trying next...", type(gemini_err).__name__)

    # --- Fallback to Groq if Gemini failed ---
    if response_text is None and groq_client:
        for groq_model in ["qwen/qwen3.6-27b", "openai/gpt-oss-120b"]:
            try:
                response = await asyncio.to_thread(
                    groq_client.chat.completions.create,
                    model=groq_model,
                    messages=messages,
                    temperature=0.2,
                    max_tokens=4000,
                    response_format={"type": "json_object"},
                )
                response_text = response.choices[0].message.content
                logging.info("AI response received from Groq (%s)", groq_model)
                break
            except Exception as groq_err:
                logging.warning("Groq %s failed: %s", groq_model, type(groq_err).__name__)

    if response_text is None:
        raise RuntimeError("All AI providers (Gemini, Groq) failed")

    # Parse JSON response
    cleaned = response_text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*\n?", "", cleaned)
    cleaned = re.sub(r"\n?\s*```\s*$", "", cleaned)
    cleaned = cleaned.strip()

    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError:
        m = re.search(r"\{[\s\S]*\}", cleaned)
        if m:
            try:
                data = json.loads(m.group(0))
            except json.JSONDecodeError:
                data = None
        else:
            data = None

    # Resilient fallback: If model returned raw markdown instead of valid JSON structure
    if not data or not isinstance(data, dict):
        logging.warning("Recovering response into valid Islamic structured schema")
        data = {
            "detailed_answer": cleaned,
            "answer": "",
            "explanation": "",
            "quran_refs": [],
            "custom_hadiths": [],
            "scholarly_notes": "Consult traditional scholarly commentaries for comparative madhhab analysis.",
            "conclusion": "And Allah knows best.",
            "evidence_type": "Scholarly Guidance",
            "related_duas": [],
        }

    return data


async def generate_scholarly_notes(question: str, answer: str, explanation: str, session_id: str) -> str:
    """Short scholarly-notes completion when the main model left it empty."""
    if not groq_client:
        raise RuntimeError("Groq API key not configured")

    system_msg = (
        "You are an Islamic scholarship summarizer. Output ONLY a plain paragraph "
        "(2-3 sentences, ~40-60 words) describing the scholarly landscape: mention "
        "the four Sunni madhahib (Hanafi, Maliki, Shafi'i, Hanbali) where they differ, "
        "note key scholars (Ibn Taymiyyah, An-Nawawi, Ibn Baz, Al-Albani). "
        "No JSON. No greetings. End with 'Allah knows best.' if uncertainty exists."
    )

    user_text = (
        f"QUESTION: {question}\n\n"
        f"PRELIMINARY ANSWER: {answer}\n\n"
        f"EXPLANATION: {explanation}\n\n"
        "Write the scholarly notes paragraph now."
    )

    response = await asyncio.to_thread(
        groq_client.chat.completions.create,
        model="llama-3.3-70b-versatile",
        messages=[
            {"role": "system", "content": system_msg},
            {"role": "user", "content": user_text},
        ],
        temperature=0.3,
        max_tokens=300,
    )

    text = response.choices[0].message.content.strip()
    text = re.sub(r"^```[a-z]*\s*|\s*```$", "", text)
    text = text.strip('"').strip()
    return text


# ── Routes ────────────────────────────────────────────────────────────────────
@api.get("/")
async def root():
    return {"name": "DeenGuide API", "status": "ok"}


@api.get("/health")
async def health():
    """Keep-alive endpoint — returns instantly. Frontend pings this on startup to wake Render."""
    with source_database() as conn:
        hadith_loaded = conn.execute("SELECT count(*) FROM records").fetchone()[0]
    return {
        "status": "ok",
        "hadith_preloaded": hadith_loaded,
        "ts": _time.time(),
    }


# ── AI ──
@api.post("/ai/ask", response_model=AskResponse)
async def ai_ask(req: AskRequest, owner=Depends(history_owner)):
    # Input validation
    if not req.question or not req.question.strip():
        raise HTTPException(status_code=422, detail="Question cannot be empty")
    if len(req.question.strip()) < 3:
        raise HTTPException(status_code=422, detail="Question is too short. Please ask a complete question.")
    if len(req.question) > 2000:
        raise HTTPException(status_code=422, detail="Question is too long. Please keep it under 2000 characters.")

    session_id = req.session_id or str(uuid.uuid4())

    rag_hits = await asyncio.to_thread(retrieve_hadiths_v2, req.question)
    duas = retrieve_duas(req.question, limit=3)

    library_text = evidence_context(rag_hits)
    duas_text = ""
    if duas:
        duas_text = "\nRELATED DUAS:\n" + "\n".join(f"- {d['title']} ({d['reference']}): {d['translation']}" for d in duas)

    context = library_text + duas_text

    try:
        data = await generate_answer(req.question, req.mode, session_id, context, req.conversation_history or [])
    except Exception:
        logging.warning("AI generation failed; serving local fallback")
        data = {
            "answer": "The AI service is temporarily unavailable. Please try again later.",
            "explanation": "",
            "notice": "No answer was generated.",
            "related_duas": [d["title"] for d in duas[:3]],
        }

    hadith_refs, quran_refs = await answer_sources(data, quran_surah, rag_hits)

    record_id = str(uuid.uuid4())
    response = AskResponse(
        id=record_id,
        question=req.question,
        answer=data.get("answer", ""),
        detailed_answer=data.get("detailed_answer"),
        explanation=data.get("explanation", ""),
        quran_refs=[QuranRef(**q) for q in quran_refs],
        hadith_refs=[HadithRef(**h) for h in hadith_refs if h],
        notice=data.get("notice"),
        related_duas=data.get("related_duas", []) or [],
        evidence_type=data.get("evidence_type"),
        scholarly_notes=data.get("scholarly_notes"),
        conclusion=data.get("conclusion"),
        created_at=datetime.now(timezone.utc).isoformat(),
    )

    response.history_saved = await save_answer(owner, response)
    return response


# ── Quran ──


@api.get("/quran/surahs")
async def quran_surahs():
    global _surah_cache_ts
    now = _time.time()
    if "list" in _surah_cache and (now - _surah_cache_ts) < _SURAH_CACHE_TTL:
        return _surah_cache["list"]
    try:
        data = await asyncio.to_thread(fetch_alquran, "/surah")
        surahs = data.get("data", [])
        # Normalize: strip leading "سُورَةُ" or "سورة" prefix from Arabic name for cleaner display
        for s in surahs:
            n = s.get("name", "")
            for pre in ("سُورَةُ ", "سُورَةُ", "سورة "):
                if n.startswith(pre):
                    n = n[len(pre):]
                    break
            s["name"] = n.strip()
        _surah_cache["list"] = surahs
        _surah_cache_ts = now
        return surahs
    except Exception as e:
        raise HTTPException(status_code=502, detail="Quran service is temporarily unavailable.")


@api.get("/quran/reciters")
async def quran_reciters():
    return RECITERS


@api.get("/quran/surah/{number}")
async def quran_surah(number: int, edition: str = Query("en.sahih"), reciter: str = Query("ar.alafasy")):
    if reciter not in RECITER_IDS:
        reciter = "ar.alafasy"
    # Get the bitrate for this reciter
    reciter_meta = next((r for r in RECITERS if r["id"] == reciter), None)
    bitrate = reciter_meta["bitrate"] if reciter_meta else 128
    try:
        # Fetch arabic + translation
        ar = await asyncio.to_thread(fetch_alquran, f"/surah/{number}/quran-uthmani")
        tr = await asyncio.to_thread(fetch_alquran, f"/surah/{number}/{edition}")
        ar_data = ar["data"]
        tr_data = tr["data"]
        strip_bismillah = number not in (1, 9)
        ayahs = []
        for idx, (a, t) in enumerate(zip(ar_data["ayahs"], tr_data["ayahs"])):
            arabic_text = a["text"]
            if strip_bismillah and idx == 0:
                arabic_text = strip_bismillah_prefix(arabic_text)
            ayahs.append({
                "number": a["numberInSurah"],
                "globalNumber": a["number"],
                "arabic": arabic_text,
                "translation": t["text"],
                "audio": f"https://cdn.islamic.network/quran/audio/{bitrate}/{reciter}/{a['number']}.mp3",
            })
        return {
            "number": ar_data["number"],
            "name": ar_data["name"],
            "englishName": ar_data["englishName"],
            "englishNameTranslation": ar_data["englishNameTranslation"],
            "revelationType": ar_data["revelationType"],
            "numberOfAyahs": ar_data["numberOfAyahs"],
            "reciter": reciter,
            "edition": edition,
            "bismillah_audio": (
                f"https://cdn.islamic.network/quran/audio/{bitrate}/{reciter}/1.mp3"
                if strip_bismillah else None
            ),
            "ayahs": ayahs,
        }
    except requests.HTTPError as e:
        raise HTTPException(status_code=502, detail="Quran service is temporarily unavailable.")
    except Exception as e:
        raise HTTPException(status_code=502, detail="Quran service is temporarily unavailable.")


@api.get("/quran/editions")
async def quran_editions():
    """Authentic translation editions grouped by language."""
    return {"editions": TRANSLATION_EDITIONS}


@api.get("/quran/tafsirs")
async def quran_tafsirs():
    """Authentic tafsir editions grouped by language."""
    return {"tafsirs": TAFSIR_EDITIONS}


QURAN_COM_TAFSIR_BASE = "https://api.quran.com/api/v4/tafsirs"
_HTML_TAG_RE = _re.compile(r"<[^>]+>")
_WS_RE = _re.compile(r"\s+")


def _strip_html(html: str) -> str:
    if not html:
        return ""
    text = _HTML_TAG_RE.sub(" ", html)
    text = text.replace("&nbsp;", " ").replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", '"')
    return _WS_RE.sub(" ", text).strip()


@api.get("/quran/tafsir/{surah}/{ayah}")
async def quran_tafsir(surah: int, ayah: int, edition: str = Query("en-tafisr-ibn-kathir")):
    """Fetch tafsir for a specific ayah. Supports both spa5k and quran.com sources."""
    meta = _TAFSIR_BY_ID.get(edition)
    # Back-compat: treat unknown slugs as spa5k.
    source = (meta or {}).get("source", "spa5k")

    try:
        if source == "quran_com":
            rid = meta.get("resource_id")
            url = f"{QURAN_COM_TAFSIR_BASE}/{rid}/by_ayah/{surah}:{ayah}"
            data = await asyncio.to_thread(lambda: requests.get(url, timeout=20).json())
            raw_text = (data.get("tafsir") or {}).get("text") or ""
            text = _strip_html(raw_text)
        else:
            # spa5k
            url = f"{TAFSIR_CDN}/{edition}/{surah}/{ayah}.json"
            data = await asyncio.to_thread(lambda: requests.get(url, timeout=20).json())
            text = data.get("text", "") or ""
        return {
            "surah": surah,
            "ayah": ayah,
            "edition": edition,
            "source": source,
            "text": text,
        }
    except Exception as e:
        raise HTTPException(status_code=502, detail="Tafsir service is temporarily unavailable.")


@api.get("/quran/search")
async def quran_search(q: str, edition: str = Query("en.sahih"), limit: int = 20):
    try:
        # Handle URL encoding for safer API requests
        from urllib.parse import quote
        safe_q = quote(q)
        data = await asyncio.to_thread(fetch_alquran, f"/search/{safe_q}/all/{edition}")
        matches = data.get("data", {}).get("matches", [])[:limit]
        return {"count": len(matches), "matches": matches}
    except requests.exceptions.HTTPError as http_err:
        # AlQuran.cloud returns 404 for 'zero matches found'
        if http_err.response.status_code == 404:
            return {"count": 0, "matches": []}
        raise HTTPException(status_code=502, detail="Quran search is temporarily unavailable.")
    except Exception as e:
        raise HTTPException(status_code=502, detail="Quran service is temporarily unavailable.")


# ── Quran Foundation User API (Reading Progress & Bookmarks) ──
QF_USER_API_BASE = "https://apis.quran.foundation/auth"

@api.post("/quran/reading-bookmark")
async def set_reading_bookmark(surah: int = Query(...), ayah: int = Query(...)):
    """Set the user's reading bookmark using Quran Foundation User API."""
    from services.verse_study import service_headers
    access_token = (await service_headers("content"))["x-auth-token"]
    client_id = os.environ.get("QURAN_FOUNDATION_CLIENT_ID")
    
    if not access_token:
        raise HTTPException(status_code=500, detail="Could not get Quran Foundation token")
    
    try:
        r = await asyncio.to_thread(
            requests.post,
            f"{QF_USER_API_BASE}/v1/bookmarks",
            json={
                "key": surah,
                "type": "ayah",
                "verseNumber": ayah,
                "isReading": True,
                "mushafId": 4  # UthmaniHafs
            },
            headers={
                "x-auth-token": access_token,
                "x-client-id": client_id,
                "Content-Type": "application/json"
            },
            timeout=10
        )
        if r.status_code == 200:
            return {"success": True, "message": f"Reading bookmark set to {surah}:{ayah}"}
        else:
            return {"success": False, "message": f"API returned {r.status_code}"}
    except Exception as e:
        return {"success": False, "message": "Bookmark service is temporarily unavailable."}


@api.get("/quran/reading-bookmark")
async def get_reading_bookmark():
    """Get the user's reading bookmark from Quran Foundation User API."""
    from services.verse_study import service_headers
    access_token = (await service_headers("content"))["x-auth-token"]
    client_id = os.environ.get("QURAN_FOUNDATION_CLIENT_ID")
    
    if not access_token:
        raise HTTPException(status_code=500, detail="Could not get Quran Foundation token")
    
    try:
        r = await asyncio.to_thread(
            requests.get,
            f"{QF_USER_API_BASE}/v1/bookmarks",
            params={"isReading": "true"},
            headers={
                "x-auth-token": access_token,
                "x-client-id": client_id,
            },
            timeout=10
        )
        if r.status_code == 200:
            return r.json()
        else:
            return {"data": None}
    except Exception:
        return {"data": None}


# ── Mount ──
api.include_router(hadith_router)
api.include_router(dua_router)
api.include_router(history_router)
api.include_router(notes_router)
api.include_router(study_router)
app.include_router(api)


logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8001))
    uvicorn.run(app, host="0.0.0.0", port=port)
