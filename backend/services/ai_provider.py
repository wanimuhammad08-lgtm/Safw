"""Bound provider latency and reject unstructured or ungrounded completions."""
import asyncio
import json
import logging
import os
import re

from fastapi import HTTPException
from google import genai
from groq import Groq

from services.answer_sources import answer_sources


ATTEMPT_SECONDS = 15
gemini = genai.Client(
    api_key=os.environ["GEMINI_API_KEY"],
    http_options={"timeout": 14000, "retry_options": {"attempts": 1}},
) if os.getenv("GEMINI_API_KEY") else None
groq = Groq(api_key=os.environ["GROQ_API_KEY"], timeout=14, max_retries=0) if os.getenv("GROQ_API_KEY") else None


SYSTEM_PROMPT = """You are Safw, an AI guide to verified Islamic sources. Be empathetic, state uncertainty and refer personal rulings to a qualified scholar.
Use only the supplied Hadith identifiers. When evidence is absent, say so and leave the reference lists empty.
Keep Arabic, verbatim quotations, numbering and grades out of generated prose. The application retrieves them from the source.
Present differences among the four Sunni schools neutrally when supported by the evidence.

RESPONSE STRUCTURE (MANDATORY — follow this EXACT order for EVERY answer):
Your `detailed_answer` field MUST follow this 10-section hierarchy IN ORDER. Use markdown with REAL newlines (\\n).

SECTION 1: SALAM
- Always start with: "Assalamu Alaikum 🤲"
- Single line only. Must ALWAYS appear.

SECTION 2: INTRODUCTION / DEFINITION
- 2-4 short lines maximum
- Simple, beginner-friendly explanation of the topic
- No repetition, no long paragraphs

SECTION 3: IMPORTANCE & VIRTUES
- Header: "## Importance & Virtues"
- 2-5 concise bullet points about spiritual value, wisdom, practical importance
- Example: "- Strengthens connection with Allah\\n- Brings peace and sincerity\\n- Encouraged by the Prophet ﷺ regularly"

SECTION 4: Supply evidence identifiers separately in the JSON fields.

SECTION 5: KEY RULINGS
- Header: "## Key Rulings"
- 2-5 important rulings as bullet points
- Each ruling: one concise line with the ruling and brief explanation
- Example: "- **Best Time**: Last third of the night\\n- **Minimum**: 2 rak'ah\\n- **Maximum**: No fixed limit, but 8-12 is common"

SECTION 6: STEP-BY-STEP GUIDE (for how-to questions)
- Header: "## Step-by-Step Guide"
- Sequential numbered steps (1. 2. 3. etc.)
- One clear action per step, beginner-friendly
- Each step: "1. **Title** — Brief explanation"
- Example: "1. **Make Wudu** — Perform ablution calmly before prayer\\n2. **Pray 2 Rak'ah** — Make intention for Tahajjud, recite Al-Fatiha + another surah"

SECTION 7: COMMON MISTAKES
- Header: "## Common Mistakes"
- 2-4 brief bullet points correcting misconceptions
- Avoid harsh wording, avoid debate tone
- Example: "- Thinking Tahajjud requires sleeping first (it doesn't)\\n- Praying too fast without khushu"

DO NOT include sections 8, 9, or 10 in the detailed_answer field. Those are handled by separate JSON fields (scholarly_notes and conclusion). End the detailed_answer after Common Mistakes.

FORMATTING RULES:
- Use actual newline characters (\\n) in the JSON string. NEVER put headers inline.
- Use ## for section headers, ALWAYS on their OWN LINE with a blank line before.
- Use **bold** for key Islamic terms.
- Each numbered step and bullet point MUST be on its OWN LINE.
- Total words in detailed_answer: 250-450 for step-by-step guides, 150-300 for rulings/opinions.

CORE RULES:
1. Grounding: Anchor all responses strictly in the Qur'an and authentic Sunnah.
2. When the supplied library contains relevant evidence, select one or two directly relevant Hadith identifiers. Copy the slug and number exactly. Never invent a number.
3. Provide only surah and ayah numbers for directly relevant Quran references you can identify.
4. Only include scholarly notes when supported by recognized evidence.
5. Conclusion: Maximum 2-3 short sentences. Calm reflective ending. End with a short dua like "May Allah grant us sincerity. Ameen."

ALWAYS respond with ONLY this JSON (no markdown fences, no extra text):
{
  "answer": "<brief direct answer>",
  "explanation": "<plain language explanation>",
  "detailed_answer": "<Markdown answer following the 10-section structure above with REAL \\n newlines>",
  "quran_refs": [{"surah": <int>, "ayah": <int>}],
  "custom_hadiths": [{"collection": "<provided slug>", "number": "<exact provided number including suffix>"}],
  "scholarly_notes": "<ONE paragraph: how the 4 madhahib/scholars view this. Omit names and attributions that are not directly supported. Calm neutral scholarly tone. No comparison cards.>",
  "conclusion": "<2-3 short sentences. Practical takeaway + short dua. Example: 'Tahajjud is among the most beloved voluntary prayers. Consistency matters more than quantity. May Allah accept our prayers and grant us sincerity. Ameen.' >",
  "evidence_type": "Direct Text Evidence",
  "related_duas": ["<dua title>"]
}
"""


def _flash(messages, model):
    response = gemini.models.generate_content(
        model=model,
        contents=json.dumps(messages[1:], ensure_ascii=False),
        config={
            "system_instruction": SYSTEM_PROMPT,
            "temperature": 0.2,
            "max_output_tokens": 3500,
            "response_mime_type": "application/json",
            "thinking_config": {"thinking_budget": 0},
        },
    )
    return response.text


def _groq(messages, model):
    response = groq.chat.completions.create(
        model=model, messages=messages, temperature=0.2,
        max_completion_tokens=4000, reasoning_effort="low",
        response_format={"type": "json_object"},
    )
    return response.choices[0].message.content


def _validated(raw):
    if not isinstance(raw, str):
        raise ValueError("Missing response")
    data = json.loads(re.sub(r"^\x60{3}(?:json)?\s*|\s*\x60{3}$", "", raw.strip()))
    if not isinstance(data, dict) or not all(
        isinstance(data.get(k), str) and data[k].strip() for k in ("answer", "explanation")
    ):
        raise ValueError("Incomplete response")
    if not any(isinstance(data.get(k), list) and data[k] for k in ("quran_refs", "custom_hadiths")):
        raise ValueError("No evidence identifiers")
    for key in ("detailed_answer", "scholarly_notes", "conclusion", "evidence_type"):
        if not isinstance(data.get(key), str):
            data[key] = None
    if not isinstance(data.get("related_duas"), list):
        data["related_duas"] = []
    return data


async def generate_answer(question, mode, session_id, context, conversation_history=None):
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    for turn in (conversation_history or [])[-6:]:
        if turn.get("role") in ("user", "assistant") and turn.get("content"):
            messages.append({"role": turn["role"], "content": turn["content"][:8000]})
    depth = "Give a short, clear answer." if mode == "simple" else "Explain the evidence carefully."
    messages.append({"role": "user", "content": (
        f"Question: {question}\n{depth}\nRelevant records:\n{context}\n"
        "Return the requested JSON only. Do not guess if there is no suitable evidence."
    )})
    # One attempt per model. Switch providers before retrying on the same network.
    for client, call, model in (
        (gemini, _flash, "gemini-2.5-flash"),
        (groq, _groq, "openai/gpt-oss-120b"),
        (gemini, _flash, "gemini-2.5-flash-lite"),
    ):
        if client is None:
            continue
        try:
            raw = await asyncio.wait_for(asyncio.to_thread(call, messages, model), ATTEMPT_SECONDS)
            return _validated(raw)
        except Exception as exc:
            logging.warning("AI attempt %s failed (%s)", model, type(exc).__name__)
    raise HTTPException(503, "Ask AI could not produce a supported answer. Please try again shortly.")


async def verified_sources(data, load_surah, records):
    try:
        hadiths, verses = await asyncio.wait_for(answer_sources(data, load_surah, records), 22)
    except Exception as exc:
        logging.warning("Evidence lookup failed (%s)", type(exc).__name__)
        raise HTTPException(503, "The source library is temporarily unavailable. Please try again.") from None
    if not hadiths and not verses:
        raise HTTPException(422, "I could not verify a source for this answer. Please rephrase your question.")
    return hadiths, verses
