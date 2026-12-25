"""
Phase 11 Tests: Admin & Scholar Review System
Verifies:
1. Scholar registration, credentials, and verification checks.
2. Content flagging pipeline across corpora with assignment workflow.
3. Scholarly review approvals and revisions anchored to Source Registry.
4. Unverified source rejection under strict authenticity gate.
5. Immediate content suppression on unverified or rejected rulings.
6. Cryptographic audit ledger chaining and tamper-evident integrity verification.
"""

import pytest
from backend.services.providers.review_provider import (
    ScholarReviewService, ContentCorpus, FlagReason, FlagStatus,
    ReviewDecision, ScholarSpecialization, ScholarlyCorrection
)


@pytest.fixture
def review_svc():
    """Fresh isolated instance for each test."""
    return ScholarReviewService()


def test_scholar_registration_and_verification_guard(review_svc):
    """Verify scholar registration and that unverified scholars cannot perform reviews."""
    verified_scholar = review_svc.register_scholar(
        name="Dr. Ahmad Al-Azhari",
        email="ahmad@alazhar.edu.eg",
        institution="Al-Azhar University",
        specialization=ScholarSpecialization.HADITH_SCIENCES,
        verified=True
    )
    assert verified_scholar.scholar_id.startswith("sch_")
    assert verified_scholar.verified is True

    unverified_scholar = review_svc.register_scholar(
        name="Candidate Reviewer",
        email="candidate@example.com",
        institution="Independent",
        specialization=ScholarSpecialization.GENERAL_ISLAMIC_STUDIES,
        verified=False
    )

    # Attempting to assign or review with unverified scholar raises PermissionError
    flag = review_svc.flag_content(
        corpus=ContentCorpus.HADITH,
        content_id="bukhari:1",
        reported_by="user_42",
        reason=FlagReason.GRADING_DISPUTE,
        details="Please verify modern tahqiq notes."
    )

    with pytest.raises(PermissionError, match="not verified"):
        review_svc.assign_flag(flag.flag_id, unverified_scholar.scholar_id)

    with pytest.raises(PermissionError, match="unverified"):
        review_svc.review_content(
            scholar_id=unverified_scholar.scholar_id,
            content_id="bukhari:1",
            corpus=ContentCorpus.HADITH,
            decision=ReviewDecision.APPROVE,
            notes="LGTM",
            source_id="bukhari-corpus"
        )


def test_content_flagging_and_workflow(review_svc):
    """Verify flagging pipeline lifecycle: PENDING -> ASSIGNED (UNDER_REVIEW) -> RESOLVED."""
    scholar = review_svc.register_scholar(
        name="Shaykh Abdullah",
        email="abdullah@medina.edu.sa",
        institution="Islamic University of Madinah",
        specialization=ScholarSpecialization.HADITH_SCIENCES
    )

    flag = review_svc.flag_content(
        corpus=ContentCorpus.HADITH,
        content_id="tirmidhi:1987",
        reported_by="reader_101",
        reason=FlagReason.TRANSLATION_INACCURACY,
        details="Word 'Birr' translated too narrowly as 'kindness' instead of 'righteousness'.",
        suggested_correction="Righteousness is good character..."
    )

    assert flag.status == FlagStatus.PENDING
    assert len(review_svc.list_flags(status=FlagStatus.PENDING)) == 1

    # Assign to scholar
    assigned_flag = review_svc.assign_flag(flag.flag_id, scholar.scholar_id)
    assert assigned_flag.status == FlagStatus.UNDER_REVIEW
    assert assigned_flag.assigned_scholar_id == scholar.scholar_id

    # Scholar resolves with revision
    correction = ScholarlyCorrection(
        original_text="Kindness is good character...",
        corrected_text="Righteousness (Al-Birr) is good character...",
        scholarly_rationale="Classical lexicon lisan al-arab establishes Al-Birr encompasses all acts of virtue.",
        source_id="tirmidhi-corpus",
        canonical_ref="Jami` at-Tirmidhi, Book 27, Hadith 2389"
    )

    entry = review_svc.review_content(
        scholar_id=scholar.scholar_id,
        content_id="tirmidhi:1987",
        corpus=ContentCorpus.HADITH,
        decision=ReviewDecision.REVISE,
        notes="Translation refined with classical lexical precision.",
        flag_id=flag.flag_id,
        correction=correction
    )

    assert entry.decision == ReviewDecision.REVISE
    assert entry.provenance.source_key == "tirmidhi-corpus"
    assert flag.status == FlagStatus.RESOLVED


def test_scholar_review_source_authenticity_gate(review_svc):
    """Verify that approving or revising with an unapproved source is strictly rejected."""
    scholar = review_svc.register_scholar(
        name="Mufti Tariq",
        email="tariq@karachi.edu.pk",
        institution="Darul Uloom Karachi",
        specialization=ScholarSpecialization.FIQH_HANAFI
    )

    # Attempt to approve with completely fictional source ID
    with pytest.raises(ValueError, match="Authenticity Gate Violation"):
        review_svc.review_content(
            scholar_id=scholar.scholar_id,
            content_id="fiqh:ruling_99",
            corpus=ContentCorpus.FIQH,
            decision=ReviewDecision.APPROVE,
            notes="Ruling approved from personal blog",
            source_id="unverified-personal-blog"
        )


def test_scholar_review_rejection_and_content_suppression(review_svc):
    """Verify that rejecting or flagging content as unverified immediately suppresses it."""
    scholar = review_svc.register_scholar(
        name="Dr. Maryam",
        email="maryam@oxford.edu",
        institution="Oxford Islamic Studies Centre",
        specialization=ScholarSpecialization.HADITH_SCIENCES
    )

    content_id = "hadith:fabricated_quote_123"

    assert not review_svc.is_content_suppressed(content_id)

    # Scholar rejects fabricated statement
    entry = review_svc.review_content(
        scholar_id=scholar.scholar_id,
        content_id=content_id,
        corpus=ContentCorpus.HADITH,
        decision=ReviewDecision.REJECT,
        notes="Fabricated quote attributed to Prophet without any isnad or record in canonical collections."
    )

    assert entry.decision == ReviewDecision.REJECT
    # Must now be actively suppressed
    assert review_svc.is_content_suppressed(content_id)


def test_audit_ledger_cryptographic_chain_integrity(review_svc):
    """Verify tamper-evident hash chaining across sequential reviews and detection of alterations."""
    scholar = review_svc.register_scholar(
        name="Dr. Sulayman",
        email="sulayman@umm-alqura.edu.sa",
        institution="Umm al-Qura University",
        specialization=ScholarSpecialization.QURANIC_EXEGESIS
    )

    # Execute 3 sequential reviews
    e1 = review_svc.review_content(
        scholar_id=scholar.scholar_id,
        content_id="quran:2:255",
        corpus=ContentCorpus.QURAN,
        decision=ReviewDecision.APPROVE,
        notes="Uthmani text and Medina Mushaf reference verified.",
        source_id="quran-uthmani",
        canonical_ref="Surah Al-Baqarah, Ayah 255"
    )

    e2 = review_svc.review_content(
        scholar_id=scholar.scholar_id,
        content_id="hadith:bukhari_1",
        corpus=ContentCorpus.HADITH,
        decision=ReviewDecision.APPROVE,
        notes="Niyyah Hadith authentication reaffirmed.",
        source_id="bukhari-corpus",
        canonical_ref="Sahih al-Bukhari, Book 1, Hadith 1"
    )

    e3 = review_svc.review_content(
        scholar_id=scholar.scholar_id,
        content_id="dua:morning_1",
        corpus=ContentCorpus.DUA,
        decision=ReviewDecision.APPROVE,
        notes="Morning remembrance verified in Hisnul Muslim.",
        source_id="hisnul-muslim",
        canonical_ref="Hisnul Muslim, Chapter 27, Hadith 1"
    )

    # Chaining checks
    assert e1.previous_hash == "0" * 64
    assert e2.previous_hash == e1.signature_hash
    assert e3.previous_hash == e2.signature_hash

    # Full ledger integrity check must succeed
    assert review_svc.verify_audit_trail_integrity() is True

    # Tampering test: modify a note in e2
    original_notes = e2.notes
    e2.notes = "Tampered notes by unauthorized actor."
    assert review_svc.verify_audit_trail_integrity() is False

    # Restore original note, tamper with previous_hash
    e2.notes = original_notes
    assert review_svc.verify_audit_trail_integrity() is True
    e3.previous_hash = "f" * 64
    assert review_svc.verify_audit_trail_integrity() is False


def test_unsuppress_upon_verified_rectification(review_svc):
    """Verify that suppressed content can be safely restored upon verified scholarly correction."""
    scholar = review_svc.register_scholar(
        name="Shaykh Zayd",
        email="zayd@zaytuna.edu",
        institution="Zaytuna College",
        specialization=ScholarSpecialization.FIQH_MALIKI
    )

    content_id = "fiqh:question_salat_travel"

    # Initially flagged unverified
    review_svc.review_content(
        scholar_id=scholar.scholar_id,
        content_id=content_id,
        corpus=ContentCorpus.FIQH,
        decision=ReviewDecision.FLAG_UNVERIFIED,
        notes="Citation was missing secondary madhhab consensus."
    )
    assert review_svc.is_content_suppressed(content_id) is True

    # Scholar later rectifies with four madhhabs consensus
    correction = ScholarlyCorrection(
        original_text="Shortening prayer is only allowed over 50 miles.",
        corrected_text="Shortening prayer (Qasr) is established across the four madhhabs for travelers with varying distance estimations (approx 48 miles / 4 buruds according to Jumhur).",
        scholarly_rationale="Balanced classical representation across Hanafi, Maliki, Shafi'i, and Hanbali texts.",
        source_id="fiqh-four-madhhabs",
        canonical_ref="Al-Hidayah; Al-Majmu'"
    )

    review_svc.review_content(
        scholar_id=scholar.scholar_id,
        content_id=content_id,
        corpus=ContentCorpus.FIQH,
        decision=ReviewDecision.REVISE,
        notes="Rectified with classical comparative references.",
        correction=correction
    )

    # Must no longer be suppressed
    assert review_svc.is_content_suppressed(content_id) is False
