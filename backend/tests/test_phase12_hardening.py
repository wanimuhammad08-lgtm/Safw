"""
Phase 12 Tests: Production Hardening & Security
Verifies:
1. OWASP Security Headers (CSP, HSTS, X-Frame-Options, X-Content-Type-Options).
2. Zero Secret Exposure & Masking Guard (Bearer tokens, API keys, client secrets).
3. Input Sanitization & Injection Defense (NoSQL operators, XSS, SQL injections).
4. System Health & Source Registry verification audit.
"""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.services.providers.security_provider import (
    SecurityHeadersMiddleware, SecretMasker, InputSanitizer,
    SystemHealthGuard, system_health_guard
)


@pytest.fixture
def secure_app_client():
    """Test client wrapping a FastAPI instance with SecurityHeadersMiddleware."""
    app = FastAPI()
    app.add_middleware(SecurityHeadersMiddleware)

    @app.get("/api/test-secure")
    def secure_endpoint():
        return {"status": "ok", "message": "Secure response"}

    return TestClient(app)


def test_owasp_security_headers(secure_app_client):
    """Verify that all OWASP production security headers are strictly applied."""
    res = secure_app_client.get("/api/test-secure")
    assert res.status_code == 200

    headers = res.headers
    assert headers["x-content-type-options"] == "nosniff"
    assert headers["x-frame-options"] == "DENY"
    assert headers["x-xss-protection"] == "1; mode=block"
    assert "max-age=31536000" in headers["strict-transport-security"]
    assert headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert "default-src 'self'" in headers["content-security-policy"]
    assert "camera=()" in headers["permissions-policy"]


def test_zero_secret_exposure_masking():
    """Verify that API keys, Bearer tokens, and secrets are completely redacted."""
    raw_log = "Error in auth: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.invalid token with api_key=sk_live_9988776655443322 and qf_sec_abcd1234efgh5678"
    masked = SecretMasker.mask_string(raw_log)

    assert "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9" not in masked
    assert "sk_live_9988776655443322" not in masked
    assert "qf_sec_abcd1234efgh5678" not in masked
    assert "[REDACTED_SECRET]" in masked

    # Test nested dictionary redaction
    payload = {
        "username": "believer_user",
        "client_secret": "qf_sec_very_secret_key_12345",
        "nested": {
            "api_key": "sec_key_xyz987",
            "safe_data": "Normal Islamic search query"
        },
        "tokens": ["Bearer my_secret_token_12345", "safe_token_data"]
    }
    sanitized = SecretMasker.mask_dict(payload)

    assert sanitized["client_secret"] == "[REDACTED_SECRET]"
    assert sanitized["nested"]["api_key"] == "[REDACTED_SECRET]"
    assert sanitized["nested"]["safe_data"] == "Normal Islamic search query"
    assert "my_secret_token_12345" not in str(sanitized["tokens"])


def test_input_sanitizer_injection_defense():
    """Verify detection and neutralization of XSS, NoSQL, and SQL injection vectors."""
    # XSS threats
    assert not InputSanitizer.is_safe("<script>alert('xss')</script>")
    assert not InputSanitizer.is_safe("javascript:document.cookie")

    # NoSQL operator injection threats
    assert not InputSanitizer.is_safe("{\"username\": {\"$gt\": \"\"}}")
    assert not InputSanitizer.is_safe("{\"email\": {\"$where\": \"sleep(1000)\"}}")
    assert not InputSanitizer.is_safe("{\"$regex\": \".*\"}")

    # SQL injection threats
    assert not InputSanitizer.is_safe("' UNION ALL SELECT NULL, password FROM users --")
    assert not InputSanitizer.is_safe("admin'; DROP TABLE sources; --")

    # Safe authentic Islamic queries
    assert InputSanitizer.is_safe("Surah Al-Baqarah Ayah 255")
    assert InputSanitizer.is_safe("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ")
    assert InputSanitizer.is_safe("How to pray Tahajjud according to Hanafi fiqh?")

    # Neutralization
    cleaned = InputSanitizer.sanitize("Hello <script>alert(1)</script> World")
    assert cleaned == "Hello  World"


def test_system_health_guard_metrics():
    """Verify health guard returns deep metrics and validates critical source registry entries."""
    health = system_health_guard.get_health_status()

    assert health["status"] == "healthy"
    assert health["uptime_seconds"] >= 0
    assert health["security"]["secrets_shield"] == "active"
    assert health["security"]["owasp_headers"] == "enforced"
    assert health["security"]["zero_client_secret_logging"] is True
    assert health["source_registry"]["critical_sources_verified"] is True
    assert health["source_registry"]["tier_1_scripture"] is True
    assert health["source_registry"]["tier_2_hadith"] is True
