"""
DeenGuide — Islamic Calendar Engine (Phase 6, revised)
Includes:
- Tabular Astronomical Gregorian <-> Hijri Date Conversion
- Region Registry: Automatic offset resolution per ISO 3166-1 country code
- Moon Sighting Authority Types (Astronomical / Local Sighting / Royal Observatory)
- `get_hijri_for_region(date, country_code)` for automatic regional Hijri date
- 12 Canonical Hijri Month Registry with sacred month markers
- Islamic Holy Days Calculator

Region offset logic:
  -1  → South Asia (PK, IN, BD, AF, MY, ID ...) — local moon sighting, 1 day behind Saudi
   0  → Middle East / Saudi base (SA, AE, KW, QA, BH, OM, EG, TR, US, GB, EU ...) — astronomical/Umm al-Qura
  +1  → Rare advance regions (some East Africa countries that observe 1 day early)
"""

import math
from datetime import date, datetime, timedelta
from typing import Dict, Any, List, Optional, Tuple


# ─────────────────────────────────────────────────────────────────────────────
# Region Registry
# Maps ISO 3166-1 alpha-2 country codes to:
#   - offset: int (-1, 0, +1) — days relative to Saudi astronomical base
#   - method: str — authoritative method used in that country
#   - authority: str — the body/institution that announces the moon
# ─────────────────────────────────────────────────────────────────────────────

REGION_CALENDAR_REGISTRY: Dict[str, Dict[str, Any]] = {
    # ── Saudi Arabia + Gulf Cluster (Umm al-Qura / Astronomical base) ──────
    "SA": {"offset": 0,  "method": "astronomical", "authority": "Umm al-Qura Calendar (Saudi Arabia)"},
    "AE": {"offset": 0,  "method": "astronomical", "authority": "UAE Moon Sighting Committee"},
    "KW": {"offset": 0,  "method": "astronomical", "authority": "Kuwait Awqaf Ministry"},
    "QA": {"offset": 0,  "method": "astronomical", "authority": "Qatar Awqaf Ministry"},
    "BH": {"offset": 0,  "method": "astronomical", "authority": "Bahrain Awqaf Ministry"},
    "OM": {"offset": 0,  "method": "astronomical", "authority": "Oman Moon Sighting Committee"},
    "YE": {"offset": 0,  "method": "local_sighting", "authority": "Yemen Supreme Court"},
    "JO": {"offset": 0,  "method": "local_sighting", "authority": "Jordan Awqaf Ministry"},
    "SY": {"offset": 0,  "method": "local_sighting", "authority": "Syria Awqaf Ministry"},
    "LB": {"offset": 0,  "method": "local_sighting", "authority": "Lebanon Dar al-Fatwa"},
    "IQ": {"offset": 0,  "method": "local_sighting", "authority": "Iraq Supreme Religious Authority"},

    # ── North Africa ─────────────────────────────────────────────────────────
    "EG": {"offset": 0,  "method": "astronomical", "authority": "Dar al-Ifta al-Misriyyah (Egypt)"},
    "LY": {"offset": 0,  "method": "local_sighting", "authority": "Libya Awqaf General Authority"},
    "TN": {"offset": 0,  "method": "astronomical", "authority": "Tunisia Mufti Office"},
    "DZ": {"offset": 0,  "method": "local_sighting", "authority": "Algeria Ministry of Religious Affairs"},
    "MA": {"offset": 0,  "method": "royal_observatory", "authority": "Moroccan Royal Observatory & Supreme Council"},
    "MR": {"offset": 0,  "method": "local_sighting", "authority": "Mauritania Dar al-Ifta"},
    "SD": {"offset": 0,  "method": "local_sighting", "authority": "Sudan Islamic Fiqh Academy"},

    # ── South Asia (Local Moon Sighting — consistently 1 day behind Saudi) ──
    "PK": {"offset": -1, "method": "local_sighting", "authority": "Pakistan Ruet-e-Hilal Committee"},
    "IN": {"offset": -1, "method": "local_sighting", "authority": "All India Muslim Personal Law Board"},
    "BD": {"offset": -1, "method": "local_sighting", "authority": "Bangladesh Islamic Foundation"},
    "AF": {"offset": -1, "method": "local_sighting", "authority": "Afghanistan Moon Sighting Committee"},
    "NP": {"offset": -1, "method": "local_sighting", "authority": "Nepal Muslim Council"},

    # ── Southeast Asia ────────────────────────────────────────────────────────
    "MY": {"offset": 0,  "method": "royal_observatory", "authority": "JAKIM / Royal Observatory Malaysia"},
    "ID": {"offset": 0,  "method": "local_sighting",    "authority": "Indonesian Ministry of Religious Affairs (Kemenag)"},
    "SG": {"offset": 0,  "method": "astronomical",      "authority": "MUIS Singapore"},
    "BN": {"offset": 0,  "method": "astronomical",      "authority": "Brunei Timbalan Mufti"},
    "PH": {"offset": 0,  "method": "local_sighting",    "authority": "National Commission on Muslim Filipinos"},

    # ── Central Asia ──────────────────────────────────────────────────────────
    "TJ": {"offset": 0,  "method": "local_sighting", "authority": "Tajikistan Council of Ulema"},
    "UZ": {"offset": 0,  "method": "local_sighting", "authority": "Uzbekistan Muslim Board"},
    "KZ": {"offset": 0,  "method": "local_sighting", "authority": "Kazakhstan Muslim Board"},
    "TM": {"offset": 0,  "method": "local_sighting", "authority": "Turkmenistan Spiritual Board"},
    "KG": {"offset": 0,  "method": "local_sighting", "authority": "Kyrgyzstan Spiritual Board"},
    "AZ": {"offset": 0,  "method": "astronomical",   "authority": "Azerbaijan Caucasus Muslim Board"},

    # ── Iran (follows Shia jurisprudence, typically 1 day different) ─────────
    "IR": {"offset": 0,  "method": "astronomical", "authority": "Iran Supreme Leader Office / Tehran Observatory"},

    # ── Turkey ────────────────────────────────────────────────────────────────
    "TR": {"offset": 0,  "method": "astronomical", "authority": "Diyanet İşleri Başkanlığı (Turkey)"},

    # ── Sub-Saharan Africa ────────────────────────────────────────────────────
    "NG": {"offset": 0,  "method": "local_sighting", "authority": "Nigeria Supreme Council for Islamic Affairs"},
    "GH": {"offset": 0,  "method": "local_sighting", "authority": "Ghana Muslim Representative Council"},
    "SN": {"offset": 0,  "method": "local_sighting", "authority": "Senegal National Committee for Moon Sighting"},
    "TZ": {"offset": 0,  "method": "local_sighting", "authority": "Tanzania Chief Kadhi"},
    "KE": {"offset": 0,  "method": "local_sighting", "authority": "Kenya Supreme Council of Kenya Muslims"},
    "ET": {"offset": 0,  "method": "local_sighting", "authority": "Ethiopia Islamic Affairs Supreme Council"},
    "SO": {"offset": 0,  "method": "local_sighting", "authority": "Somalia Ministry of Islamic Affairs"},

    # ── Western / Diaspora (Follow Saudi / ISNA) ─────────────────────────────
    "US": {"offset": 0,  "method": "astronomical", "authority": "ISNA / Fiqh Council of North America"},
    "CA": {"offset": 0,  "method": "astronomical", "authority": "ISNA Canada"},
    "GB": {"offset": 0,  "method": "astronomical", "authority": "UK Hilal Committee / ISNA UK"},
    "DE": {"offset": 0,  "method": "astronomical", "authority": "Zentralrat der Muslime in Deutschland"},
    "FR": {"offset": 0,  "method": "astronomical", "authority": "CFCM France"},
    "NL": {"offset": 0,  "method": "astronomical", "authority": "CMO Netherlands"},
    "BE": {"offset": 0,  "method": "astronomical", "authority": "EMB Belgium"},
    "AU": {"offset": 0,  "method": "astronomical", "authority": "AFIC Australia"},
    "NZ": {"offset": 0,  "method": "astronomical", "authority": "FIANZ New Zealand"},
    "ZA": {"offset": 0,  "method": "local_sighting", "authority": "MJC South Africa"},
}

# Default fallback for unknown regions (Saudi astronomical base)
_DEFAULT_REGION_ENTRY: Dict[str, Any] = {
    "offset": 0,
    "method": "astronomical",
    "authority": "Umm al-Qura Calendar (Saudi Arabia) — Default"
}


def get_region_info(country_code: str) -> Dict[str, Any]:
    """
    Retrieve region calendar metadata for a given ISO 3166-1 alpha-2 code.
    Falls back to Saudi astronomical base if country is unknown.
    """
    return REGION_CALENDAR_REGISTRY.get(country_code.upper(), _DEFAULT_REGION_ENTRY)


HIJRI_MONTHS: List[Dict[str, Any]] = [
    {"number": 1,  "name_ar": "المحرم",       "name_en": "Muharram",        "transliteration": "Muharram",        "is_sacred": True},
    {"number": 2,  "name_ar": "صفر",           "name_en": "Safar",           "transliteration": "Safar",           "is_sacred": False},
    {"number": 3,  "name_ar": "ربيع الأول",    "name_en": "Rabi' al-Awwal",  "transliteration": "Rabi' al-Awwal",  "is_sacred": False},
    {"number": 4,  "name_ar": "ربيع الثاني",   "name_en": "Rabi' al-Thani",  "transliteration": "Rabi' al-Thani",  "is_sacred": False},
    {"number": 5,  "name_ar": "جمادى الأولى",  "name_en": "Jumada al-Ula",   "transliteration": "Jumada al-Ula",   "is_sacred": False},
    {"number": 6,  "name_ar": "جمادى الآخرة",  "name_en": "Jumada al-Akhirah","transliteration": "Jumada al-Akhirah","is_sacred": False},
    {"number": 7,  "name_ar": "رجب",           "name_en": "Rajab",           "transliteration": "Rajab",           "is_sacred": True},
    {"number": 8,  "name_ar": "شعبان",         "name_en": "Sha'ban",         "transliteration": "Sha'ban",         "is_sacred": False},
    {"number": 9,  "name_ar": "رمضان",         "name_en": "Ramadan",         "transliteration": "Ramadan",         "is_sacred": False, "is_fasting_month": True},
    {"number": 10, "name_ar": "شوال",          "name_en": "Shawwal",         "transliteration": "Shawwal",         "is_sacred": False},
    {"number": 11, "name_ar": "ذو القعدة",     "name_en": "Dhu al-Qa'dah",  "transliteration": "Dhu al-Qa'dah",  "is_sacred": True},
    {"number": 12, "name_ar": "ذو الحجة",      "name_en": "Dhu al-Hijjah",  "transliteration": "Dhu al-Hijjah",  "is_sacred": True, "is_hajj_month": True},
]

HOLY_EVENTS: List[Dict[str, Any]] = [
    {"name_en": "Islamic New Year",                      "name_ar": "رأس السنة الهجرية",       "hijri_month": 1,  "hijri_day": 1,  "category": "Major Event"},
    {"name_en": "Day of Ashura",                         "name_ar": "يوم عاشوراء",             "hijri_month": 1,  "hijri_day": 10, "category": "Fasting Sunnah"},
    {"name_en": "Mawlid an-Nabi",                        "name_ar": "مولد النبي ﷺ",            "hijri_month": 3,  "hijri_day": 12, "category": "Historical Event"},
    {"name_en": "Isra' and Mi'raj",                      "name_ar": "الإسراء والمعراج",        "hijri_month": 7,  "hijri_day": 27, "category": "Historical Event"},
    {"name_en": "Mid-Sha'ban (Night of Bara'ah)",        "name_ar": "ليلة النصف من شعبان",    "hijri_month": 8,  "hijri_day": 15, "category": "Virtuous Night"},
    {"name_en": "First Day of Ramadan",                  "name_ar": "أول أيام شهر رمضان",     "hijri_month": 9,  "hijri_day": 1,  "category": "Fasting Month"},
    {"name_en": "Laylat al-Qadr Search Window (27th Night)", "name_ar": "ليلة القدر (ليلة 27)", "hijri_month": 9, "hijri_day": 27, "category": "Sacred Night"},
    {"name_en": "Eid al-Fitr",                           "name_ar": "عيد الفطر المبارك",      "hijri_month": 10, "hijri_day": 1,  "category": "Major Eid"},
    {"name_en": "Day of Tarwiyah (Hajj Day 1)",          "name_ar": "يوم التروية",             "hijri_month": 12, "hijri_day": 8,  "category": "Hajj Ritual"},
    {"name_en": "Day of Arafah",                         "name_ar": "يوم عرفة",               "hijri_month": 12, "hijri_day": 9,  "category": "Hajj Ritual / Fasting Sunnah"},
    {"name_en": "Eid al-Adha",                           "name_ar": "عيد الأضحى المبارك",     "hijri_month": 12, "hijri_day": 10, "category": "Major Eid"},
    {"name_en": "Days of Tashreeq",                      "name_ar": "أيام التشريق",           "hijri_month": 12, "hijri_day": 11, "category": "Hajj Days"},
]


class IslamicCalendarEngine:

    @staticmethod
    def gregorian_to_julian_day(year: int, month: int, day: int) -> float:
        if month <= 2:
            year -= 1
            month += 12
        a = math.floor(year / 100)
        b = 2 - a + math.floor(a / 4)
        return math.floor(365.25 * (year + 4716)) + math.floor(30.6001 * (month + 1)) + day + b - 1524.5

    @staticmethod
    def julian_day_to_gregorian(jd: float) -> date:
        j = jd + 0.5
        i = math.floor(j)
        if i > 2299160:
            a = math.floor((i - 1867216.25) / 36524.25)
            b = i + 1 + a - math.floor(a / 4)
        else:
            b = i
        c = b + 1524
        d = math.floor((c - 122.1) / 365.25)
        e = math.floor(365.25 * d)
        g = math.floor((c - e) / 30.6001)
        day = int(c - e - math.floor(30.6001 * g))
        month = int(g - 1 if g < 13.5 else g - 13)
        year = int(d - 4716 if month > 2.5 else d - 4715)
        return date(year, month, day)

    @classmethod
    def gregorian_to_hijri(cls, target_date: date, day_offset: int = 0) -> Dict[str, Any]:
        """
        Convert Gregorian date to Hijri using the Kuwaiti tabular algorithm.

        Args:
            target_date: Gregorian date to convert.
            day_offset: Regional sighting adjustment (-1, 0, +1).
                        Prefer using `get_hijri_for_region()` for automatic resolution.
        """
        d = target_date + timedelta(days=day_offset)
        jd = cls.gregorian_to_julian_day(d.year, d.month, d.day)

        # Tabular astronomical calculation (epoch 1948438 = Kuwaiti/standard base)
        l = jd - 1948438 + 10632
        n = math.floor((l - 1) / 10631)
        l = l - 10631 * n + 354
        j = (math.floor((10985 - l) / 5316)) * (math.floor((50 * l) / 17719)) \
            + (math.floor(l / 5670)) * (math.floor((43 * l) / 15238))
        l = l - (math.floor((30 - j) / 15)) * (math.floor((17719 * j) / 50)) \
            - (math.floor(j / 16)) * (math.floor((15238 * j) / 43)) + 29

        month_idx = math.floor((24 * l) / 709)
        day = int(l - math.floor((709 * month_idx) / 24))
        year = int(30 * n + j - 30)
        month = int(month_idx)

        if month < 1:
            month = 1
        elif month > 12:
            month = 12

        # Guard: day=0 means boundary edge — clamp to 1
        if day < 1:
            day = 1

        m_info = HIJRI_MONTHS[month - 1]

        return {
            "year": year,
            "month": month,
            "day": day,
            "month_name_ar": m_info["name_ar"],
            "month_name_en": m_info["name_en"],
            "month_transliteration": m_info["transliteration"],
            "is_sacred_month": m_info["is_sacred"],
            "day_offset": day_offset,
            "gregorian_date": target_date.isoformat(),
            "formatted_en": f"{day} {m_info['name_en']} {year} AH",
            "formatted_ar": f"{day} {m_info['name_ar']} {year} هـ",
        }

    @classmethod
    def get_hijri_for_region(
        cls,
        target_date: date,
        country_code: str,
    ) -> Dict[str, Any]:
        """
        Convert Gregorian date to Hijri date **automatically resolved** for a given
        country/region using the Region Calendar Registry.

        Args:
            target_date: The Gregorian date.
            country_code: ISO 3166-1 alpha-2 code (e.g. 'PK', 'SA', 'GB', 'ID').

        Returns:
            Dict with all Hijri fields plus region metadata:
              - region_code: str
              - region_offset: int
              - region_method: str  (astronomical / local_sighting / royal_observatory)
              - region_authority: str
        """
        region = get_region_info(country_code)
        offset = region["offset"]
        result = cls.gregorian_to_hijri(target_date, day_offset=offset)
        result.update({
            "region_code": country_code.upper(),
            "region_offset": offset,
            "region_method": region["method"],
            "region_authority": region["authority"],
        })
        return result

    @classmethod
    def hijri_to_gregorian(cls, year: int, month: int, day: int) -> date:
        """Convert Hijri date (year, month, day) back to Gregorian date."""
        y = year - 1
        m = month - 1
        # Epoch 1948438 matches gregorian_to_hijri for bidirectional consistency
        jd = 1948438 + y * 354 + math.floor((11 * y + 3) / 30) \
             + math.floor(29.5001 * m + 0.5) + day
        return cls.julian_day_to_gregorian(jd)

    @classmethod
    def calculate_holy_days(
        cls, hijri_year: int, country_code: str = "SA"
    ) -> List[Dict[str, Any]]:
        """
        Calculate exact Gregorian dates for all major Islamic events in a given
        Hijri year, automatically adjusted for the target region.

        Args:
            hijri_year: The Hijri year (e.g. 1448).
            country_code: ISO 3166-1 alpha-2 code for automatic offset. Defaults to 'SA'.
        """
        region = get_region_info(country_code)
        offset = region["offset"]
        events = []
        for ev in HOLY_EVENTS:
            g_date = cls.hijri_to_gregorian(hijri_year, ev["hijri_month"], ev["hijri_day"])
            # Apply region offset: positive offset = region sees moon 1 day later
            adjusted_g_date = g_date + timedelta(days=offset)
            events.append({
                "event_en": ev["name_en"],
                "event_ar": ev["name_ar"],
                "category": ev["category"],
                "hijri_date": f"{ev['hijri_day']} {HIJRI_MONTHS[ev['hijri_month']-1]['name_en']} {hijri_year} AH",
                "gregorian_date": adjusted_g_date.isoformat(),
                "day_of_week": adjusted_g_date.strftime("%A"),
                "region_code": country_code.upper(),
                "region_authority": region["authority"],
            })
        return events


calendar_engine = IslamicCalendarEngine()
