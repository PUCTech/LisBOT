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

# Per call, in milliseconds.
GEMINI_TIMEOUT_MS = int(os.environ.get("GEMINI_TIMEOUT_MS", "30000"))
