"""
DeenGuide — Admin & Scholar Review System (Phase 11)
Enforces the Master Blueprint Governance: "Authenticity first. Technology second."

Key Capabilities:
1. Content Flagging Pipeline: Users & automated monitors can flag content across corpora
   (Quran, Hadith, Dua, Fiqh, AI Responses) for inaccuracies, grading disputes, or bias.
2. Verified Scholar Registry: Scholars are profiled with formal specializations (Quranic Exegesis,
   Hadith Sciences, Four Madhhabs) and credentials.
3. Rigorous Verification Pipeline:
   - Reject or flag unverified content candidates.
   - Mandate approved Source Registry provenance on all revisions and approvals.
   - Suppress unverified content instantly across platform retrieval and AI.
4. Cryptographic Tamper-Evident Audit Ledger:
   - Chained SHA-256 hashes recording every review decision, scholar signature, rationale, and timestamp.
   - Full chain integrity validation.
"""

import hashlib
import json
import uuid
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone
from enum import Enum
from typing import Dict, List, Optional, Any

from backend.services.providers.base import Provenance
from backend.services.providers.source_registry import source_registry, APPROVED_SOURCES


class ContentCorpus(str, Enum):
    QURAN = "quran"
    HADITH = "hadith"
    DUA = "dua"
    FIQH = "fiqh"
    AI_RESPONSE = "ai_response"
    CALENDAR = "calendar"
    ZAKAT = "zakat"


class FlagReason(str, Enum):
    TRANSLATION_INACCURACY = "translation_inaccuracy"
    GRADING_DISPUTE = "grading_dispute"
    SOURCE_MISSING = "source_missing"
    FIQH_BIAS = "fiqh_bias"
    MISATTRIBUTION = "misattribution"
    HARMFUL_CONTENT = "harmful_content"


class FlagStatus(str, Enum):
    PENDING = "pending"
    UNDER_REVIEW = "under_review"
    RESOLVED = "resolved"
    DISMISSED = "dismissed"


class ReviewDecision(str, Enum):
    APPROVE = "approve"
    REVISE = "revise"
    FLAG_UNVERIFIED = "flag_unverified"
    REJECT = "reject"


class ScholarSpecialization(str, Enum):
    QURANIC_EXEGESIS = "quranic_exegesis"
    HADITH_SCIENCES = "hadith_sciences"
    FIQH_HANAFI = "fiqh_hanafi"
    FIQH_MALIKI = "fiqh_maliki"
    FIQH_SHAFI_I = "fiqh_shafi_i"
    FIQH_HANBALI = "fiqh_hanbali"
    GENERAL_ISLAMIC_STUDIES = "general_islamic_studies"


@dataclass
class ScholarProfile:
    scholar_id: str
    name: str
    email: str
    institution: str
    specialization: ScholarSpecialization
    verified: bool = True
    created_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


@dataclass
class ContentFlag:
    flag_id: str
    corpus: ContentCorpus
    content_id: str
    reported_by: str
    reason: FlagReason
    details: str
    suggested_correction: Optional[str] = None
    status: FlagStatus = FlagStatus.PENDING
    assigned_scholar_id: Optional[str] = None
    created_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


@dataclass
class ScholarlyCorrection:
    original_text: str
    corrected_text: str
    scholarly_rationale: str
    source_id: str
    canonical_ref: str


@dataclass
class AuditLogEntry:
    entry_id: str
    content_id: str
    corpus: ContentCorpus
    scholar_id: str
    decision: ReviewDecision
    notes: str
    provenance: Optional[Provenance]
    timestamp: str
    flag_id: Optional[str] = None
    correction: Optional[ScholarlyCorrection] = None
    previous_hash: str = "0" * 64
    signature_hash: str = ""

    def calculate_hash(self) -> str:
        """Computes deterministic SHA-256 digest of this entry chained to previous_hash."""
        prov_dict = None
        if self.provenance:
            prov_dict = {
                "source_key": self.provenance.source_key,
                "canonical_ref": self.provenance.canonical_ref,
                "authority_level": self.provenance.authority_level,
                "grading": self.provenance.grading,
                "grading_authority": self.provenance.grading_authority,
                "license": self.provenance.license
            }
        payload = {
            "entry_id": self.entry_id,
            "content_id": self.content_id,
            "corpus": self.corpus.value if isinstance(self.corpus, Enum) else self.corpus,
            "scholar_id": self.scholar_id,
            "decision": self.decision.value if isinstance(self.decision, Enum) else self.decision,
            "notes": self.notes,
            "provenance": prov_dict,
            "timestamp": self.timestamp,
            "flag_id": self.flag_id,
            "correction": asdict(self.correction) if self.correction else None,
            "previous_hash": self.previous_hash,
        }
        serialized = json.dumps(payload, sort_keys=True)
        return hashlib.sha256(serialized.encode("utf-8")).hexdigest()


class ScholarReviewService:
    """Service managing scholarly review, content flagging, and tamper-evident audit ledger."""

    def __init__(self):
        self.scholars: Dict[str, ScholarProfile] = {}
        self.flags: Dict[str, ContentFlag] = {}
        self.audit_log: List[AuditLogEntry] = []
        self.suppressed_content: set[str] = set()

    def register_scholar(
        self,
        name: str,
        email: str,
        institution: str,
        specialization: ScholarSpecialization,
        verified: bool = True
    ) -> ScholarProfile:
        """Registers a scholarly authority to conduct reviews and sign audits."""
        scholar_id = f"sch_{uuid.uuid4().hex[:10]}"
        scholar = ScholarProfile(
            scholar_id=scholar_id,
            name=name,
            email=email,
            institution=institution,
            specialization=specialization,
            verified=verified
        )
        self.scholars[scholar_id] = scholar
        return scholar

    def get_scholar(self, scholar_id: str) -> Optional[ScholarProfile]:
        return self.scholars.get(scholar_id)

    def flag_content(
        self,
        corpus: ContentCorpus,
        content_id: str,
        reported_by: str,
        reason: FlagReason,
        details: str,
        suggested_correction: Optional[str] = None
    ) -> ContentFlag:
        """Flags a content item for scholarly review."""
        flag_id = f"flag_{uuid.uuid4().hex[:10]}"
        flag = ContentFlag(
            flag_id=flag_id,
            corpus=corpus,
            content_id=content_id,
            reported_by=reported_by,
            reason=reason,
            details=details,
            suggested_correction=suggested_correction,
            status=FlagStatus.PENDING
        )
        self.flags[flag_id] = flag
        return flag

    def get_flag(self, flag_id: str) -> Optional[ContentFlag]:
        return self.flags.get(flag_id)

    def list_flags(
        self,
        status: Optional[FlagStatus] = None,
        corpus: Optional[ContentCorpus] = None
    ) -> List[ContentFlag]:
        """Lists flags filtered by status or corpus."""
        results = list(self.flags.values())
        if status:
            results = [f for f in results if f.status == status]
        if corpus:
            results = [f for f in results if f.corpus == corpus]
        return results

    def assign_flag(self, flag_id: str, scholar_id: str) -> ContentFlag:
        """Assigns a flag to a specific scholar for review."""
        flag = self.get_flag(flag_id)
        if not flag:
            raise KeyError(f"Flag '{flag_id}' not found.")
        scholar = self.get_scholar(scholar_id)
        if not scholar:
            raise KeyError(f"Scholar '{scholar_id}' not found.")
        if not scholar.verified:
            raise PermissionError(f"Scholar '{scholar_id}' is not verified.")

        flag.assigned_scholar_id = scholar_id
        flag.status = FlagStatus.UNDER_REVIEW
        flag.updated_at = datetime.now(timezone.utc).isoformat()
        return flag

    def review_content(
        self,
        scholar_id: str,
        content_id: str,
        corpus: ContentCorpus,
        decision: ReviewDecision,
        notes: str,
        flag_id: Optional[str] = None,
        correction: Optional[ScholarlyCorrection] = None,
        source_id: Optional[str] = None,
        canonical_ref: Optional[str] = None,
    ) -> AuditLogEntry:
        """
        Executes a formal scholarly review decision with strict Source Registry validation
        and records a cryptographically signed entry into the audit ledger.
        """
        # 1. Verify scholar credentials
        scholar = self.get_scholar(scholar_id)
        if not scholar:
            raise KeyError(f"Scholar '{scholar_id}' does not exist.")
        if not scholar.verified:
            raise PermissionError(f"Scholar '{scholar.name}' ({scholar_id}) is unverified.")

        provenance: Optional[Provenance] = None

        # 2. Strict Authenticity Validation for approvals & revisions
        if decision in (ReviewDecision.APPROVE, ReviewDecision.REVISE):
            target_source_id = correction.source_id if correction else source_id
            target_ref = correction.canonical_ref if correction else canonical_ref

            if not target_source_id:
                raise ValueError("Approved or revised content must specify a source_id.")
            if not source_registry.verify_source(target_source_id):
                raise ValueError(
                    f"Authenticity Gate Violation: Source '{target_source_id}' is not registered in Source Registry."
                )

            source_meta = source_registry.get_source_metadata(target_source_id)
            provenance = Provenance(
                source_key=target_source_id,
                canonical_ref=target_ref or "Scholarly Review Consensus",
                grading="Authenticated by Scholar Review",
                grading_authority=scholar.name,
                authority_level=source_meta.get("authority_level", 2),
                license=source_meta.get("license", "Public Domain")
            )

            # If it was previously suppressed, clear suppression upon verified approval/revision
            if content_id in self.suppressed_content:
                self.suppressed_content.discard(content_id)

        elif decision in (ReviewDecision.FLAG_UNVERIFIED, ReviewDecision.REJECT):
            # Suppress content immediately from platform display & AI retrieval
            self.suppressed_content.add(content_id)

        # 3. Update flag if associated
        if flag_id:
            flag = self.get_flag(flag_id)
            if flag:
                if decision == ReviewDecision.REJECT and "invalid" in notes.lower():
                    flag.status = FlagStatus.DISMISSED
                else:
                    flag.status = FlagStatus.RESOLVED
                flag.updated_at = datetime.now(timezone.utc).isoformat()

        # 4. Create Audit Log Entry with Hash Chaining
        prev_hash = self.audit_log[-1].signature_hash if self.audit_log else ("0" * 64)
        entry_id = f"audit_{uuid.uuid4().hex[:12]}"
        now_ts = datetime.now(timezone.utc).isoformat()

        entry = AuditLogEntry(
            entry_id=entry_id,
            content_id=content_id,
            corpus=corpus,
            scholar_id=scholar_id,
            decision=decision,
            notes=notes,
            provenance=provenance,
            timestamp=now_ts,
            flag_id=flag_id,
            correction=correction,
            previous_hash=prev_hash
        )
        entry.signature_hash = entry.calculate_hash()
        self.audit_log.append(entry)

        return entry

    def is_content_suppressed(self, content_id: str) -> bool:
        """Returns True if content has been flagged as unverified or rejected by scholars."""
        return content_id in self.suppressed_content

    def get_audit_trail(
        self,
        content_id: Optional[str] = None,
        scholar_id: Optional[str] = None
    ) -> List[AuditLogEntry]:
        """Retrieves audit trail records with optional filtering."""
        trail = self.audit_log
        if content_id:
            trail = [e for e in trail if e.content_id == content_id]
        if scholar_id:
            trail = [e for e in trail if e.scholar_id == scholar_id]
        return trail

    def verify_audit_trail_integrity(self) -> bool:
        """
        Cryptographically verifies the entire audit ledger chain.
        Returns True only if:
        1. Each entry's signature_hash matches its recalculated hash.
        2. Each entry's previous_hash precisely links to the predecessor's signature_hash.
        """
        if not self.audit_log:
            return True

        expected_prev_hash = "0" * 64
        for idx, entry in enumerate(self.audit_log):
            if entry.previous_hash != expected_prev_hash:
                return False
            calculated = entry.calculate_hash()
            if calculated != entry.signature_hash:
                return False
            expected_prev_hash = entry.signature_hash

        return True


# Global singleton instance
scholar_review_service = ScholarReviewService()
