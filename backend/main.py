import os
import asyncio
import logging

from fastapi import FastAPI
from fastapi.routing import APIRouter
from core.web import configure_cors
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from core.config import db
from services.verse_notes import router as notes_router
from services.verse_study import router as study_router
from services.quran_library import router as library_router
from services.voice_search import router as voice_router
from services.qa_history import router as history_router
from routes import ai, quran, hadith, duas

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")

limiter = Limiter(key_func=get_remote_address, default_limits=["100/minute"])
app = FastAPI(title="DeenGuide API")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)
configure_cors(app)

api = APIRouter(prefix="/api")


@api.get("/")
async def root():
    return {"name": "DeenGuide API", "status": "ok"}


api.include_router(ai.router)
api.include_router(history_router)
api.include_router(voice_router)
api.include_router(notes_router)
api.include_router(study_router)
api.include_router(library_router)
api.include_router(quran.router)
api.include_router(hadith.router)
api.include_router(duas.router)

app.include_router(api)


@app.on_event("startup")
async def startup():
    logging.info("DeenGuide API started — Hadith powered by Sunnah.com")


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8001))
    uvicorn.run(app, host="0.0.0.0", port=port)
