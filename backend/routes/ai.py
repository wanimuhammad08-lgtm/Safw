import uuid
import asyncio
from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import Depends, APIRouter, HTTPException

from services.qa_history import history_owner, save_answer
from core.models import AskRequest, AskResponse, QuranRef, HadithRef
from services.dua_service import dua_service
from services.answer_sources import evidence_context, retrieve_hadiths_v2
from services.ai_provider import generate_answer, verified_sources
from routes.quran import quran_surah
from core.hadith_data import extract_keywords, keyword_score

router = APIRouter()


def retrieve_duas(question: str, limit: int = 3) -> List[Dict[str, Any]]:
    keywords = extract_keywords(question)
    if not keywords:
        return []
    scored = []
    for dua in dua_service.duas.values():
        topic = dua_service.topics.get(dua["topic_id"])
        topic_title = topic["title"] if topic else ""
        haystack = f"{topic_title} {dua['translation']}".lower()
        score = keyword_score(haystack, keywords)
        if score > 0:
            d_copy = dict(dua)
            d_copy["title"] = topic_title
            scored.append((score, d_copy))
    scored.sort(key=lambda x: -x[0])
    return [d for _, d in scored[:limit]]


@router.post("/ai/ask", response_model=AskResponse)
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

    data = await generate_answer(req.question, req.mode, session_id, context, req.conversation_history or [])
    hadith_refs, quran_refs = await verified_sources(data, quran_surah, rag_hits)
    data["related_duas"] = list(dict.fromkeys(d["title"] for d in duas if d["title"] in (data.get("related_duas") or [])))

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
