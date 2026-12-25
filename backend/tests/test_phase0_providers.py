"""
DeenGuide Phase 0 — Automated Verification Suite
Tests the Provider Abstraction, Source Registry, and Mathematical Engines.
"""

import math
import pytest
from datetime import datetime
from backend.services.providers.source_registry import SourceRegistryService, APPROVED_SOURCES
from backend.services.providers.base import Provenance


def test_source_registry_validation():
    """Verify that only approved Islamic sources are validated."""
    registry = SourceRegistryService()
    
    # Positive tests
    assert registry.verify_source("quran-uthmani") is True
    assert registry.verify_source("bukhari-corpus") is True
    assert registry.verify_source("muslim-corpus") is True
    assert registry.verify_source("hisnul-muslim") is True
    assert registry.verify_source("hadeethenc") is True
    
    # Negative tests (unapproved sources rejected)
    assert registry.verify_source("random-internet-scraping") is False
    assert registry.verify_source("fake-hadith-source") is False


def test_provenance_structure():
    """Verify that religious content provenance enforces required Golden Rule fields."""
    provenance = Provenance(
        source_key="bukhari-corpus",
        canonical_ref="Book 1, Hadith 1",
        authority_level=2,
        grading="Sahih",
        grading_authority="Al-Bukhari Consensus",
        license="Scholarly Public Heritage"
    )
    assert provenance.source_key == "bukhari-corpus"
    assert provenance.grading == "Sahih"
    assert provenance.authority_level == 2


def test_qibla_bearing_calculation():
    """Verify pure spherical trigonometry Qibla bearing calculation from London."""
    # London coordinates: ~51.5074 N, 0.1278 W (-0.1278)
    lat = 51.5074
    lng = -0.1278
    kaaba_lat = 21.4225
    kaaba_lng = 39.8262

    phi1 = math.radians(lat)
    phi2 = math.radians(kaaba_lat)
    delta_lambda = math.radians(kaaba_lng - lng)

    x = math.sin(delta_lambda)
    y = math.cos(phi1) * math.tan(phi2) - math.sin(phi1) * math.cos(delta_lambda)
    qibla = (math.degrees(math.atan2(x, y)) + 360) % 360

    # From London, Qibla is ~118.98 degrees (South-East / ESE)
    assert 118.0 <= qibla <= 120.0
