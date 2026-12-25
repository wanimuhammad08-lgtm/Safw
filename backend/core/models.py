from typing import List, Optional, Dict
from pydantic import BaseModel, Field


class AskRequest(BaseModel):
    question: str
    mode: str = "deep"
    session_id: Optional[str] = Field(None, max_length=128)
    conversation_history: Optional[List[Dict[str, str]]] = Field(None, max_length=24)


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
    evidence_type: Optional[str] = None
    scholarly_notes: Optional[str] = None
    conclusion: Optional[str] = None
    created_at: str
