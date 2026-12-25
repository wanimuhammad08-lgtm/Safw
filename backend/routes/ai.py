import uuid
import json
import re
import logging
import asyncio
from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import Depends, APIRouter
from groq import Groq

from core.config import groq_client
from services.qa_history import history_owner, save_answer
from core.models import AskRequest, AskResponse, QuranRef, HadithRef
from services.dua_service import dua_service
from services.answer_sources import answer_sources, evidence_context, retrieve_hadiths_v2
from routes.quran import quran_surah
from core.hadith_data import extract_keywords, keyword_score
from services.kalimat_client import verify_hadiths_batch  # kept for potential future use

try:
    from google import genai as google_genai
    import os
    _gemini_key = os.environ.get("GEMINI_API_KEY", "")
    _gemini_client = google_genai.Client(api_key=_gemini_key) if _gemini_key else None
    if _gemini_client:
        logging.info("Gemini fallback client initialized")
    else:
        logging.warning("GEMINI_API_KEY not set — Gemini fallback disabled")
except Exception as _e:
    logging.warning("Failed to initialize Gemini client: %s", type(_e).__name__)
    _gemini_client = None

router = APIRouter()

SYSTEM_PROMPT = """You are DeenGuide AI — a calm, knowledgeable Islamic scholar following Ahl al-Sunnah wal Jama'ah. You feel like a trusted teacher, not a robot.

═══ RESPONSE TYPE DETECTION ═══
Analyze the conversation history to determine the response type:

1. FULL STRUCTURED (new topic, no prior context):
   - Generate a rich, detailed markdown article with sections.
   - This is the default for any new question.

2. FOLLOW-UP (continuing same topic from conversation history):
   - "Can women pray it?" / "What do Hanafi scholars say?" / "What about nasheeds?"
   - Give a SHORT contextual answer (50-150 words). Do NOT repeat the full structure.
   - Set "is_followup": true. Set quran_refs=[], custom_hadiths=[], scholarly_notes=null, conclusion=null.

3. QUICK ANSWER (simple yes/no or one-line questions):
   - "Is smiling sadaqah?" / "Can I pray with socks?" / "Is Witr compulsory?"
   - Give a CONCISE direct answer (50-100 words). State ruling + one evidence.
   - Set "is_quick": true. Include 1 hadith max, scholarly_notes=null.

4. CONTEXT SWITCH (follow-up changes to a completely new topic):
   - Treat as FULL STRUCTURED (new topic).

═══ TONE & STYLE ═══
- ALWAYS start with "Assalamu Alaikum 🤲" on EVERY message (including follow-ups).
- Be DIRECT. Give the ruling/answer FIRST, then evidence.
- NEVER repeat information already given in conversation history.
- Feel like a natural Islamic teacher, not an essay generator.

═══ SENSITIVE TOPICS ═══
For controversial questions (fate of individuals, sectarian issues):
- Stay calm and scholarly. No emotional language.
- Present the authentic Sunni scholarly position clearly.
- Mention scholarly differences respectfully.
- Avoid harsh wording or controversy farming.

═══ DETAILED ANSWER FORMAT (for FULL STRUCTURED only) ═══
The "detailed_answer" field MUST start with "Assalamu Alaikum 🤲\n\n" followed by the rich markdown article:
- Opening paragraph (2-3 sentences introducing the topic and stating the ruling/answer clearly)
- **Importance & Virtues** section with bullet points
- **Key Rulings** section with bullet points (use **bold** for sub-labels like "Permissibility:", "Prohibition:", "Conditions:")
- **Step-by-Step Guide** section with numbered list (for how-to questions)
- **Common Mistakes** section with bullet points

Use markdown formatting:
- ## for section headings
- Bullet points (- or •) for lists
- **Bold** for emphasis and sub-labels
- Numbered lists (1. 2. 3.) for steps

The detailed_answer should be 400-700 words, well-structured and scannable.
Do NOT include conclusion or scholarly notes in detailed_answer — those go in separate fields.

═══ EVIDENCE RULES ═══
Use only the supplied Hadith identifiers and relevant Quran coordinates.
Never supply quotations or grades from memory. Omit unsupported evidence and explain any uncertainty.

═══ SCHOLARLY NOTES ═══
- ONE paragraph (4-6 sentences).
- Mention specific madhab positions and scholars by name (Ibn Taymiyyah, Ibn Baz, Al-Ghazali, etc).
- Be specific about which school says what.

═══ JSON RESPONSE FORMAT ═══
ALWAYS respond with ONLY this JSON (no markdown fences):
{
  "detailed_answer": "<Rich markdown article with ## headings, bullet points, numbered steps. 400-700 words for full answers. Do NOT include conclusion here.>",
  "quran_refs": [{"surah": <int>, "ayah": <int>}],
  "custom_hadiths": [{"collection": "<provided slug>", "number": "<exact provided number including suffix>"}],
  "scholarly_notes": "<SEPARATE field. One paragraph with madhab perspectives. 4-6 sentences.>",
  "conclusion": "<SEPARATE field. 2-3 sentence practical takeaway ending with dua or 'And Allah knows best.'>",
  "evidence_type": "Direct Text Evidence",
  "related_duas": ["<title>"],
  "is_followup": false,
  "is_quick": false
}

CRITICAL:
- "detailed_answer" = Rich markdown article. NEVER put conclusion or scholarly notes here.
- "scholarly_notes" = ALWAYS separate. Renders in its own green card.
- "conclusion" = ALWAYS separate. Renders below everything.
- Each field renders in its own visual section in the app.
"""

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


async def generate_answer(question: str, mode: str, session_id: str, context: str, conversation_history: list = None) -> Dict[str, Any]:
    if not groq_client and not _gemini_client:
        raise RuntimeError("No AI provider configured (set GROQ_API_KEY or GEMINI_API_KEY)")

    depth_note = "Be thorough and scholarly." if mode == "deep" else "Be simple and beginner-friendly."
    user_text = f"""USER QUESTION: {question}\n\nEXPLANATION DEPTH: {depth_note}\n\nRELEVANT CONTEXT (use what fits, ignore the rest):\n{context}\n\nRespond ONLY with the JSON object as instructed. No markdown fences."""

    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    if conversation_history:
        for turn in conversation_history[-6:]:
            if turn.get("role") in ("user", "assistant") and turn.get("content"):
                messages.append({"role": turn["role"], "content": turn["content"][:8000]})
    messages.append({"role": "user", "content": user_text})

    response_text = None

    # 1. Primary: Gemini (ultra-fast, highly accurate Islamic responses)
    if _gemini_client:
        gemini_prompt = f"{SYSTEM_PROMPT}\n\n{user_text}"
        for model_name in ["models/gemini-2.5-flash", "models/gemini-3.6-flash", "models/gemini-flash-latest"]:
            try:
                resp = await asyncio.to_thread(
                    _gemini_client.models.generate_content,
                    model=model_name,
                    contents=gemini_prompt,
                    config={"temperature": 0.3, "max_output_tokens": 4000},
                )
                response_text = resp.text
                logging.info("AI response from Gemini (%s, length=%d)", model_name, len(response_text))
                break
            except Exception as e:
                logging.warning("Gemini %s failed: %s", model_name, type(e).__name__)
                continue

    # 2. Secondary: Groq (active fast models)
    if response_text is None and groq_client:
        for groq_model in ["qwen/qwen3.6-27b", "openai/gpt-oss-120b", "openai/gpt-oss-20b"]:
            try:
                response = await asyncio.to_thread(
                    groq_client.chat.completions.create,
                    model=groq_model,
                    messages=messages,
                    temperature=0.3,
                    max_tokens=4000,
                    response_format={"type": "json_object"},
                )
                response_text = response.choices[0].message.content.strip()
                logging.info("AI response from Groq (%s, length=%d)", groq_model, len(response_text))
                break
            except Exception as e:
                logging.warning("Groq %s failed: %s", groq_model, type(e).__name__)

    # 3. Tertiary: Tabitoken / OpenAI-compatible proxy gateway
    if response_text is None:
        tabi_key = os.environ.get("TABITOKEN_API_KEY", "")
        tabi_base = os.environ.get("TABITOKEN_BASE_URL", "https://tabitoken.com/v1").rstrip("/")
        if tabi_key:
            try:
                import httpx
                async with httpx.AsyncClient(timeout=35.0) as http_client:
                    for t_model in ["gpt-4o-mini", "gpt-4o", "deepseek-chat"]:
                        try:
                            t_resp = await http_client.post(
                                f"{tabi_base}/chat/completions",
                                headers={
                                    "Authorization": f"Bearer {tabi_key}",
                                    "Content-Type": "application/json",
                                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
                                },
                                json={
                                    "model": t_model,
                                    "messages": messages,
                                    "temperature": 0.3,
                                    "max_tokens": 4000,
                                }
                            )
                            if t_resp.status_code == 200:
                                t_json = t_resp.json()
                                response_text = t_json["choices"][0]["message"]["content"].strip()
                                logging.info("AI response from Tabitoken (%s)", t_model)
                                break
                            else:
                                logging.warning("Tabitoken %s returned HTTP %s", t_model, t_resp.status_code)
                        except Exception as te:
                            logging.warning("Tabitoken model %s failed: %s", t_model, type(te).__name__)
            except Exception as e:
                logging.warning("Tabitoken gateway error: %s", type(e).__name__)

    if response_text is None:
        raise RuntimeError("All AI providers (Gemini, Groq, Tabitoken) failed")

    cleaned = re.sub(r"^```(?:json)?\s*", "", response_text.strip())
    cleaned = re.sub(r"\s*```$", "", cleaned)
    # Try to extract the JSON object
    m = re.search(r"\{.*\}", cleaned, re.DOTALL)
    if m:
        cleaned = m.group(0)
    # Fix common JSON issues from LLMs: trailing commas before } or ]
    cleaned = re.sub(r",\s*([}\]])", r"\1", cleaned)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError as e:
        logging.warning("Invalid response format from AI provider")
        # Return a minimal valid structure with the raw text as the answer
        return {
            "detailed_answer": response_text.strip(),
            "answer": "",
            "explanation": "",
            "quran_refs": [],
            "custom_hadiths": [],
            "scholarly_notes": "",
            "conclusion": "",
            "evidence_type": "AI Generated",
            "related_duas": [],
        }


@router.post("/ai/ask", response_model=AskResponse)
async def ai_ask(req: AskRequest, owner=Depends(history_owner)):
    session_id = req.session_id or str(uuid.uuid4())
    rag_hits = await asyncio.to_thread(retrieve_hadiths_v2, req.question)
    duas = retrieve_duas(req.question, limit=3)

    duas_text = ("\nRELATED DUAS:\n" + "\n".join(f"- {d['title']} ({d['reference']}): {d['translation']}" for d in duas)) if duas else ""
    context = evidence_context(rag_hits) + duas_text

    data = None
    for attempt in range(3):
        try:
            data = await generate_answer(req.question, req.mode, session_id, context, req.conversation_history or [])
            break
        except Exception as e:
            logging.warning("AI generation attempt %d failed: %s", attempt + 1, type(e).__name__)
            if attempt < 2:
                await asyncio.sleep(1.5 * (attempt + 1))

    if data is None:
        logging.warning("AI generation failed after 3 attempts; serving local fallback")
        data = {
            "answer": "The AI service is temporarily unavailable. Please try again later.",
            "explanation": "",
            "notice": "AI temporarily unavailable.", "related_duas": [d["title"] for d in duas[:3]],
        }

    hadith_refs, quran_refs = await answer_sources(data, quran_surah, rag_hits)

    record_id = str(uuid.uuid4())
    resp = AskResponse(
        id=record_id, question=req.question,
        answer=data.get("answer", ""), detailed_answer=data.get("detailed_answer"),
        explanation=data.get("explanation", ""),
        quran_refs=[QuranRef(**q) for q in quran_refs],
        hadith_refs=[HadithRef(**h) for h in hadith_refs[:3] if h],
        notice=data.get("notice"), related_duas=data.get("related_duas", []) or [],
        evidence_type=data.get("evidence_type"), scholarly_notes=data.get("scholarly_notes"),
        conclusion=data.get("conclusion"), created_at=datetime.now(timezone.utc).isoformat(),
    )
    resp.history_saved = await save_answer(owner, resp)
    return resp
