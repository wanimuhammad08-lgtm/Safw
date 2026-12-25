"""
DeenGuide Phase 5 — Automated Verification Suite
Tests Astronomical Prayer Calculations, 7 Conventions, Asr Juristic Methods,
and Spherical Trigonometry Qibla Bearing Accuracy across Major World Cities.
"""

import pytest
from datetime import date
from backend.services.providers.prayer_provider import PrayerTimesEngine, CONVENTIONS


def test_qibla_bearing_accuracy_worldwide():
    """Verify great-circle spherical trigonometry Qibla bearing from major world cities."""
    # London
    london_qibla = PrayerTimesEngine.calculate_qibla_bearing(51.5074, -0.1278)
    assert 118.0 <= london_qibla <= 120.0, f"London Qibla expected ~118.98, got {london_qibla}"

    # New York
    ny_qibla = PrayerTimesEngine.calculate_qibla_bearing(40.7128, -74.0060)
    assert 57.0 <= ny_qibla <= 60.0, f"New York Qibla expected ~58.48, got {ny_qibla}"

    # Tokyo
    tokyo_qibla = PrayerTimesEngine.calculate_qibla_bearing(35.6762, 139.6503)
    assert 292.0 <= tokyo_qibla <= 295.0, f"Tokyo Qibla expected ~293.02, got {tokyo_qibla}"

    # Sydney
    sydney_qibla = PrayerTimesEngine.calculate_qibla_bearing(-33.8688, 151.2093)
    assert 276.0 <= sydney_qibla <= 279.0, f"Sydney Qibla expected ~277.50, got {sydney_qibla}"

    # Cairo
    cairo_qibla = PrayerTimesEngine.calculate_qibla_bearing(30.0444, 31.2357)
    assert 135.0 <= cairo_qibla <= 138.0, f"Cairo Qibla expected ~136.63, got {cairo_qibla}"


def test_prayer_conventions_validity():
    """Verify all 7 calculation conventions return non-empty solar times."""
    test_d = date(2026, 9, 10)
    # London coordinates: 51.5074, -0.1278, UTC+1 (BST)
    for conv_code, conv_info in CONVENTIONS.items():
        times = PrayerTimesEngine.calculate_prayer_times(
            target_date=test_d,
            lat=51.5074,
            lng=-0.1278,
            timezone_offset=1.0,
            convention=conv_code
        )
        assert times["fajr"] != "--:--"
        assert times["sunrise"] != "--:--"
        assert times["dhuhr"] != "--:--"
        assert times["asr"] != "--:--"
        assert times["maghrib"] != "--:--"
        assert times["isha"] != "--:--"
        assert times["convention"] == conv_info["name"]


def test_asr_juristic_methods_difference():
    """Verify Hanafi Asr is strictly later than Standard (Shafi'i/Maliki/Hanbali) Asr."""
    test_d = date(2026, 9, 10)
    std_times = PrayerTimesEngine.calculate_prayer_times(
        target_date=test_d, lat=31.5204, lng=74.3587, timezone_offset=5.0, convention="KARACHI", asr_juristic="Standard"
    )
    hanafi_times = PrayerTimesEngine.calculate_prayer_times(
        target_date=test_d, lat=31.5204, lng=74.3587, timezone_offset=5.0, convention="KARACHI", asr_juristic="Hanafi"
    )

    std_asr_min = int(std_times["asr"].split(":")[0]) * 60 + int(std_times["asr"].split(":")[1])
    hanafi_asr_min = int(hanafi_times["asr"].split(":")[0]) * 60 + int(hanafi_times["asr"].split(":")[1])

    assert hanafi_asr_min > std_asr_min, f"Hanafi Asr ({hanafi_times['asr']}) must be later than Standard Asr ({std_times['asr']})"


def test_monthly_schedule_generation():
    """Verify full 30-day monthly schedule generation."""
    schedule = PrayerTimesEngine.generate_monthly_schedule(
        year=2026, month=9, lat=51.5074, lng=-0.1278, timezone_offset=1.0, convention="MWL"
    )
    assert len(schedule) == 30
    assert schedule[0]["day"] == 1
    assert schedule[29]["day"] == 30
    assert "times" in schedule[0]
    assert schedule[0]["times"]["dhuhr"] != "--:--"
