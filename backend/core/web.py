"""Browser access settings shared by both API entry points."""
import os

from starlette.middleware.cors import CORSMiddleware


def configure_cors(app):
    @app.middleware("http")
    async def response_headers(request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["X-Frame-Options"] = "DENY"
        if request.url.path.startswith(("/api/ai/", "/api/quran/notes", "/api/quran/reading-")):
            response.headers["Cache-Control"] = "private, no-store"
        return response

    default = ""
    configured = os.environ.get("CORS_ORIGINS", default)
    origins = [url.strip().rstrip("/") for url in configured.split(",") if url.strip()]
    if "*" in origins:
        raise ValueError("CORS_ORIGINS requires explicit frontend origins")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_origin_regex=r"http://(?:localhost|127\.0\.0\.1)(?::[0-9]{1,5})?" if not os.getenv("RENDER") and os.getenv("APP_ENV") != "production" else None,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-History-Key"],
    )
