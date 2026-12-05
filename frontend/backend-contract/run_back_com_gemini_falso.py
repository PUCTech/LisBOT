"""
Sobe o back-end REAL do LisBOT (branch feat/gemini-rag) trocando só a chamada ao
Gemini por uma resposta falsa. Serve para testar o front sem chave nem internet.

    BACK_SRC=/caminho/LisBOT/backend/src python run_back_com_gemini_falso.py

Gatilhos na pergunta:  #503 = Gemini sobrecarregado,  #502 = erro de chamada,
#vazio = resposta sem texto,  #lento = demora 5 s.
"""
import os, sys, time
from types import SimpleNamespace

SRC = os.environ.get("BACK_SRC", "backend/src")
sys.path.insert(0, SRC)
sys.path.insert(0, os.path.join(SRC, "domain"))
os.environ.setdefault("GEMINI_API_KEY", "chave-falsa")
os.environ.setdefault("GEMINI_MODELS", "modelo-falso")

from google.genai import errors  # noqa: E402
from service import geminiService  # noqa: E402

PSEUDO = (
    "Aqui vai um exemplo:\n\n```pseudocodigo Soma\n"
    "s ← 0\npara i de 1 até n repita\n  s ← s + i\n```\n"
)


def fake_generate_content(model, contents, config):
    texto = str(contents)
    if "#503" in texto:
        raise errors.ServerError(503, {"error": {"message": "overloaded", "status": "UNAVAILABLE"}})
    if "#502" in texto:
        raise errors.ClientError(400, {"error": {"message": "API key not valid. chave-secreta-xyz", "status": "INVALID_ARGUMENT"}})
    if "#lento" in texto:
        time.sleep(5)
    if "#vazio" in texto:
        return SimpleNamespace(text=None)
    return SimpleNamespace(text=f"Resposta falsa do Gemini para: {texto[:60]}\n\n{PSEUDO}")


geminiService._client = SimpleNamespace(models=SimpleNamespace(generate_content=fake_generate_content))

import uvicorn  # noqa: E402
import main  # noqa: E402

uvicorn.run(main.app, host="127.0.0.1", port=int(os.environ.get("PORT", "8000")))
