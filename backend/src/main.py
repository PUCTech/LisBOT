import sys
from pathlib import Path

# O código existente importa "from MessageDomain import Message".
# Para funcionar sem mexer nele, colocamos a pasta domain/ no caminho de import.
sys.path.insert(0, str(Path(__file__).parent / "domain"))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from controller.chatController import router as chat_router

app = FastAPI(title="LisBOT API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000 "],   # o Next.js, mais pra frente
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chat_router)


@app.get("/health")
def health():
    return {"status": "ok"}