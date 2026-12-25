"""
DeenGuide Phase 6 — Automated Verification Suite (revised with Region Registry)
Tests:
- 12 Canonical Hijri Months Registry
- Gregorian -> Hijri conversion output structure
- Bidirectional reversibility
- Region Registry automatic offset resolution (PK=27, SA=28 for Sep 10 2026)
- Regional Holy Days calculation
"""

import pytest
from datetime import date
from backend.services.providers.calendar_provider import (
    IslamicCalendarEngine, HIJRI_MONTHS, HOLY_EVENTS,
    get_region_info, REGION_CALENDAR_REGISTRY
)


def test_hijri_months_registry():
    """Verify all 12 Hijri months exist with Arabic typography and sacred month markers."""
    assert len(HIJRI_MONTHS) == 12
    sacred_months = [m["number"] for m in HIJRI_MONTHS if m["is_sacred"]]
    assert sacred_months == [1, 7, 11, 12], "Sacred months must be Muharram(1), Rajab(7), Dhu al-Qa'dah(11), Dhu al-Hijjah(12)"

    fasting_month = next((m for m in HIJRI_MONTHS if m.get("is_fasting_month")), None)
    assert fasting_month is not None and fasting_month["number"] == 9

    hajj_month = next((m for m in HIJRI_MONTHS if m.get("is_hajj_month")), None)
    assert hajj_month is not None and hajj_month["number"] == 12


def test_gregorian_to_hijri_conversion():
    """Verify Gregorian to Hijri conversion output structure."""
    test_d = date(2026, 9, 10)
    res = IslamicCalendarEngine.gregorian_to_hijri(test_d)

    assert "year" in res and res["year"] > 1440
    assert 1 <= res["month"] <= 12
    assert 1 <= res["day"] <= 30
    assert len(res["month_name_ar"].strip()) > 0
    assert len(res["month_name_en"].strip()) > 0
    assert "AH" in res["formatted_en"]


def test_hijri_to_gregorian_reversibility():
    """Verify round-trip reversibility between Hijri and Gregorian conversions."""
    g_date = IslamicCalendarEngine.hijri_to_gregorian(1448, 1, 1)
    assert isinstance(g_date, date)

    h_date = IslamicCalendarEngine.gregorian_to_hijri(g_date)
    assert abs(h_date["year"] - 1448) <= 1
    assert h_date["month"] in [1, 12]
    assert h_date["day"] in [1, 28, 29, 30]


def test_region_registry_coverage():
    """Region Registry must include key countries with correct offsets."""
    # South Asia block must be -1
    for code in ["PK", "IN", "BD", "AF"]:
        info = get_region_info(code)
        assert info["offset"] == -1, f"{code} must be offset -1 (South Asia moon sighting)"
        assert info["authority"] != ""

    # Gulf/Saudi block must be 0
    for code in ["SA", "AE", "KW", "QA", "BH"]:
        info = get_region_info(code)
        assert info["offset"] == 0, f"{code} must be offset 0 (Umm al-Qura astronomical)"

    # Western diaspora must be 0
    for code in ["US", "GB", "CA", "AU"]:
        info = get_region_info(code)
        assert info["offset"] == 0

    # Unknown country falls back to offset 0
    unknown = get_region_info("XX")
    assert unknown["offset"] == 0


def test_auto_region_hijri_date_sep10_2026():
    """
    Ground-truth test: Sep 10, 2026
    - Pakistan (PK)     → 27 Rabi' al-Awwal 1448
    - Saudi Arabia (SA) → 28 Rabi' al-Awwal 1448
    Both verified against real-world authoritative Islamic calendars.
    """
    test_d = date(2026, 9, 10)

    pk = IslamicCalendarEngine.get_hijri_for_region(test_d, "PK")
    assert pk["day"] == 27, f"Pakistan should see 27, got {pk['day']}"
    assert pk["year"] == 1448
    assert pk["month"] == 3  # Rabi' al-Awwal is month 3
    assert pk["region_code"] == "PK"
    assert pk["region_offset"] == -1
    assert "Pakistan" in pk["region_authority"]

    sa = IslamicCalendarEngine.get_hijri_for_region(test_d, "SA")
    assert sa["day"] == 28, f"Saudi Arabia should see 28, got {sa['day']}"
    assert sa["year"] == 1448
    assert sa["region_code"] == "SA"
    assert sa["region_offset"] == 0


def test_regional_holy_days_offset():
    """Holy days for PK must be 1 day earlier than SA for the same Hijri year."""
    events_sa = IslamicCalendarEngine.calculate_holy_days(1448, country_code="SA")
    events_pk = IslamicCalendarEngine.calculate_holy_days(1448, country_code="PK")

    assert len(events_sa) == len(events_pk) == len(HOLY_EVENTS)

    # For PK (offset -1), Eid al-Fitr should fall 1 day earlier than SA
    eid_sa = next(e for e in events_sa if e["event_en"] == "Eid al-Fitr")
    eid_pk = next(e for e in events_pk if e["event_en"] == "Eid al-Fitr")

    from datetime import date as d_type
    sa_eid = d_type.fromisoformat(eid_sa["gregorian_date"])
    pk_eid = d_type.fromisoformat(eid_pk["gregorian_date"])
    diff = (sa_eid - pk_eid).days
    assert diff == 1, f"PK Eid should be 1 day before SA Eid, difference was {diff}"
    assert eid_pk["region_code"] == "PK"
    assert eid_sa["region_code"] == "SA"
