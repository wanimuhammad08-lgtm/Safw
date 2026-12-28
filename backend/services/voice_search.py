"""Short, opt-in search drafts. Never persist audio or treat ASR as a source."""
import asyncio
from collections import OrderedDict
import struct
import time

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from services.ai_provider import groq
from services.qa_history import history_owner

router = APIRouter(prefix="/quran")
MAX_BYTES = 44 + 12 * 16000 * 2
_attempts = OrderedDict()


def check_rate(account):
    now = time.monotonic()
    recent = [t for t in _attempts.pop(account, []) if now - t < 60]
    _attempts[account] = recent
    if len(recent) >= 5:
        raise HTTPException(429, "Wait a minute before trying again")
    recent.append(now)
    if len(_attempts) > 4096:
        _attempts.popitem(last=False)


async def read_wav(request):
    if request.headers.get("content-type", "").split(";")[0] != "audio/wav":
        raise HTTPException(415, "Expected WAV audio")
    buf = bytearray()
    async for piece in request.stream():
        if len(buf) + len(piece) > MAX_BYTES:
            raise HTTPException(413, "Maximum duration is 12 seconds")
        buf.extend(piece)
    # Only a fixed, mono, 16 kHz PCM stream. No tags, additional chunks,
    # client filenames, compressed formats or remote audio URLs.
    header = struct.pack("<4sI8sIHHIIHH4sI", b"RIFF", max(0, len(buf)-8),
                         b"WAVEfmt ", 16, 1, 1, 16000, 32000, 2, 16,
                         b"data", max(0, len(buf)-44))
    if len(buf) < 8044 or len(buf) % 2 or buf[:44] != header:
        raise HTTPException(422, "Invalid recording")
    if not any(abs(n) > 100 for n, in struct.iter_unpack("<h", buf[44:])):
        raise HTTPException(422, "No speech detected")
    return bytes(buf)


@router.post("/voice-search")
async def voice_search(request: Request, response: Response, language: str,
                       owner=Depends(history_owner)):
    account = getattr(owner, "owner", owner)
    if not account or not account.startswith("account:"):
        raise HTTPException(401, "Sign in to transcribe a recording")
    if language not in ("ar", "en"):
        raise HTTPException(422, "Unsupported language")
    if groq is None:
        raise HTTPException(503, "Transcription is unavailable")
    check_rate(account)
    clip = await read_wav(request)
    try:
        result = await asyncio.to_thread(
            groq.audio.transcriptions.create,
            file=("search.wav", clip, "audio/wav"), language=language,
            model="whisper-large-v3-turbo", temperature=0, response_format="verbose_json",
        )
        segments = result.segments or []
        if segments and all(s.get("no_speech_prob", 0) >= 0.6 for s in segments):
            text = ""
        else:
            text = result.text.strip()[:200]
    except Exception:
        raise HTTPException(503, "Transcription is unavailable") from None
    if not text:
        raise HTTPException(422, "No speech detected")
    response.headers["Cache-Control"] = "private, no-store"
    return {"text": text}
