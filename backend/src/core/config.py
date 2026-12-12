import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[3]
load_dotenv(BASE_DIR / ".env")


def _require(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        raise RuntimeError(f"Environment variable {name} is not set. See .env.example.")
    return value


JWT_SECRET = _require("JWT_SECRET")
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_MINUTES = int(os.environ.get("JWT_EXPIRE_MINUTES", "60"))

# After this many wrong passwords for one login within the window, that login gets
# 429 until the oldest of them leaves the window (see src/core/loginLimiter.py).
LOGIN_MAX_FAILURES = int(os.environ.get("LOGIN_MAX_FAILURES", "5"))
LOGIN_WINDOW_SECONDS = int(os.environ.get("LOGIN_WINDOW_MINUTES", "15")) * 60

# Comma-separated list of origins allowed to call the API (the Next.js frontend).
CORS_ORIGINS = [
    origin.strip()
    for origin in os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]

# ---------- Gemini ----------
# Optional at startup so the API and its tests run without a key; the message
# route answers 502 until GEMINI_API_KEY is set.
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")

# Tried in order: when Google is overloaded (503) the next model is used.
GEMINI_MODELS = [
    model.strip()
    for model in os.environ.get(
        "GEMINI_MODELS", "gemini-3.7-flash,gemini-3.5-flash,gemini-3.5-flash-lite"
    ).split(",")
    if model.strip()
]

# File Search store with the professor's material (RAG). Empty = answer without it.
# Created by backend/scripts/indexarMaterial.py.
GEMINI_FILE_SEARCH_STORE = os.environ.get("GEMINI_FILE_SEARCH_STORE", "")

# In milliseconds. A full solution with RAG can take 50-100 s (measured in Dec 2026: a
# pancake sort took 54 s on gemini-3.7-flash and 96 s on gemini-3.5-flash), so one model
# may use up to GEMINI_TIMEOUT_MS, and all the models together never more than
# GEMINI_DEADLINE_MS. The total leaves room for a second model after the first one times
# out, and the answer (or the error) must reach the front before its 240 s limit.
GEMINI_TIMEOUT_MS = int(os.environ.get("GEMINI_TIMEOUT_MS", "120000"))
GEMINI_DEADLINE_MS = int(os.environ.get("GEMINI_DEADLINE_MS", "230000"))


# ---------- Guardrails ----------
# Before the main answer, a quick call to a cheap model checks that the question is
# about the course (see src/service/guardService.py). Set to "false" to turn it off,
# for example to save quota while testing.
GEMINI_GUARD_ENABLED = os.environ.get("GEMINI_GUARD_ENABLED", "true").strip().lower() != "false"
# Not one of GEMINI_MODELS: each model has its own per-minute limit on the free tier, so the
# check doesn't use up the requests of the model that answers.
GEMINI_GUARD_MODEL = os.environ.get("GEMINI_GUARD_MODEL", "gemini-3.1-flash-lite")
# 10 s is the shortest deadline Google accepts. It counts against GEMINI_DEADLINE_MS, so the
# check plus the answer still reach the front within its 240 s.
GEMINI_GUARD_TIMEOUT_MS = int(os.environ.get("GEMINI_GUARD_TIMEOUT_MS", "10000"))