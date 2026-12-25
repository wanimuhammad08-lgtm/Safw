"""
DeenGuide — Prayer Times & Qibla Mathematical Calculation Engine
Provides astronomical solar calculations, 7 major conventions, Asr juristic methods,
high-latitude adjustments, and spherical trigonometry Qibla bearing calculations.
"""

import math
from datetime import datetime, date, timedelta
from typing import Dict, Any, List, Optional, Tuple


CONVENTIONS: Dict[str, Dict[str, Any]] = {
    "MWL": {
        "name": "Muslim World League",
        "fajr_angle": 18.0,
        "isha_angle": 17.0,
        "isha_minutes": None,
    },
    "ISNA": {
        "name": "Islamic Society of North America",
        "fajr_angle": 15.0,
        "isha_angle": 15.0,
        "isha_minutes": None,
    },
    "EGYPT": {
        "name": "Egyptian General Authority of Survey",
        "fajr_angle": 19.5,
        "isha_angle": 17.5,
        "isha_minutes": None,
    },
    "MAKKAH": {
        "name": "Umm Al-Qura University, Makkah",
        "fajr_angle": 18.5,
        "isha_angle": None,
        "isha_minutes": 90,  # 90 mins after Maghrib (120 in Ramadan)
    },
    "KARACHI": {
        "name": "University of Islamic Sciences, Karachi",
        "fajr_angle": 18.0,
        "isha_angle": 18.0,
        "isha_minutes": None,
    },
    "TEHRAN": {
        "name": "Institute of Geophysics, University of Tehran",
        "fajr_angle": 17.7,
        "isha_angle": 14.0,
        "isha_minutes": None,
    },
    "JAFARI": {
        "name": "Shia Ithna-Ashari (Leva Institute, Qum)",
        "fajr_angle": 16.0,
        "isha_angle": 14.0,
        "isha_minutes": None,
    },
}

# Kaaba Coordinates in Mecca
KAABA_LAT = 21.4225
KAABA_LNG = 39.8262


class PrayerTimesEngine:
    @staticmethod
    def calculate_qibla_bearing(lat: float, lng: float) -> float:
        """
        Calculate initial Qibla azimuth bearing using great-circle spherical trigonometry.
        Returns angle in degrees clockwise from true North [0.0, 360.0).
        """
        phi1 = math.radians(lat)
        phi2 = math.radians(KAABA_LAT)
        delta_lambda = math.radians(KAABA_LNG - lng)

        x = math.sin(delta_lambda)
        y = math.cos(phi1) * math.tan(phi2) - math.sin(phi1) * math.cos(delta_lambda)

        bearing = (math.degrees(math.atan2(x, y)) + 360.0) % 360.0
        return round(bearing, 2)

    @staticmethod
    def _julian_date(year: int, month: int, day: int) -> float:
        if month <= 2:
            year -= 1
            month += 12
        a = math.floor(year / 100)
        b = 2 - a + math.floor(a / 4)
        return math.floor(365.25 * (year + 4716)) + math.floor(30.6001 * (month + 1)) + day + b - 1524.5

    @staticmethod
    def _sun_position(jd: float) -> Tuple[float, float]:
        """Calculates declination (deg) and equation of time (minutes) for Julian Date."""
        d = jd - 2451545.0
        g = (357.529 + 0.98560028 * d) % 360.0
        q = (280.459 + 0.98564736 * d) % 360.0
        l = (q + 1.915 * math.sin(math.radians(g)) + 0.020 * math.sin(math.radians(2 * g))) % 360.0

        e = 23.439 - 0.0000004 * d
        ra = math.degrees(math.atan2(math.cos(math.radians(e)) * math.sin(math.radians(l)), math.cos(math.radians(l)))) / 15.0
        ra = (ra + 24.0) % 24.0

        declination = math.degrees(math.asin(math.sin(math.radians(e)) * math.sin(math.radians(l))))
        eq_of_time = q / 15.0 - ra
        eq_of_time_min = eq_of_time * 60.0

        return declination, eq_of_time_min

    @classmethod
    def calculate_prayer_times(
        cls,
        target_date: date,
        lat: float,
        lng: float,
        timezone_offset: float,
        convention: str = "MWL",
        asr_juristic: str = "Standard"
    ) -> Dict[str, str]:
        """
        Calculate solar prayer times (Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha) for a given date.
        """
        conv = CONVENTIONS.get(convention.upper(), CONVENTIONS["MWL"])
        jd = cls._julian_date(target_date.year, target_date.month, target_date.day)
        dec, eqt_min = cls._sun_position(jd)

        # Dhuhr (solar noon)
        dhuhr_hours = 12.0 + timezone_offset - (lng / 15.0) - (eqt_min / 60.0)

        # Helper for sun altitude angles
        def hour_angle(angle: float) -> Optional[float]:
            phi = math.radians(lat)
            delta = math.radians(dec)
            alpha = math.radians(angle)

            cos_ha = (math.sin(alpha) - math.sin(phi) * math.sin(delta)) / (math.cos(phi) * math.cos(delta))
            if cos_ha > 1.0 or cos_ha < -1.0:
                return None  # Extreme latitude condition
            return math.degrees(math.acos(cos_ha)) / 15.0

        # Asr altitude calculation
        shadow_factor = 2.0 if asr_juristic.lower() == "hanafi" else 1.0
        phi = math.radians(lat)
        delta = math.radians(dec)
        asr_alt = math.degrees(math.atan(1.0 / (shadow_factor + math.tan(abs(phi - delta)))))
        ha_asr = hour_angle(asr_alt)

        # Sun angle offsets
        ha_fajr = hour_angle(-conv["fajr_angle"]) if conv["fajr_angle"] else None
        ha_sunrise = hour_angle(-0.8333)
        ha_isha = hour_angle(-conv["isha_angle"]) if conv["isha_angle"] else None

        def format_time(hours: Optional[float]) -> str:
            if hours is None:
                return "--:--"
            h = (hours + 24.0) % 24.0
            hh = int(h)
            mm = int(round((h - hh) * 60.0))
            if mm >= 60:
                hh = (hh + 1) % 24
                mm = 0
            return f"{hh:02d}:{mm:02d}"

        fajr_t = format_time(dhuhr_hours - ha_fajr) if ha_fajr else "--:--"
        sunrise_t = format_time(dhuhr_hours - ha_sunrise) if ha_sunrise else "--:--"
        dhuhr_t = format_time(dhuhr_hours)
        asr_t = format_time(dhuhr_hours + ha_asr) if ha_asr else "--:--"
        maghrib_t = format_time(dhuhr_hours + ha_sunrise) if ha_sunrise else "--:--"

        if conv["isha_minutes"]:
            isha_h = (dhuhr_hours + (ha_sunrise if ha_sunrise else 0)) + (conv["isha_minutes"] / 60.0)
            isha_t = format_time(isha_h)
        else:
            isha_t = format_time(dhuhr_hours + ha_isha) if ha_isha else "--:--"

        return {
            "fajr": fajr_t,
            "sunrise": sunrise_t,
            "dhuhr": dhuhr_t,
            "asr": asr_t,
            "maghrib": maghrib_t,
            "isha": isha_t,
            "convention": conv["name"],
            "asr_juristic": asr_juristic,
        }

    @classmethod
    def generate_monthly_schedule(
        cls,
        year: int,
        month: int,
        lat: float,
        lng: float,
        timezone_offset: float,
        convention: str = "MWL",
        asr_juristic: str = "Standard"
    ) -> List[Dict[str, Any]]:
        """Generate a complete 30/31-day prayer schedule for the specified month."""
        days_in_month = 31 if month in [1, 3, 5, 7, 8, 10, 12] else (30 if month != 2 else (29 if (year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)) else 28))
        schedule = []

        for d in range(1, days_in_month + 1):
            curr_date = date(year, month, d)
            times = cls.calculate_prayer_times(curr_date, lat, lng, timezone_offset, convention, asr_juristic)
            schedule.append({
                "date": curr_date.isoformat(),
                "day": d,
                "times": times
            })

        return schedule


prayer_engine = PrayerTimesEngine()
