"""
API de REFERÊNCIA do contrato que o front-end do LisBOT espera.

NÃO é o back-end do projeto: serve para (1) testar o front com USE_MOCKS=false
antes do back ficar pronto e (2) mostrar à equipe do back exatamente o que cada
rota recebe e devolve. Dados em memória, senha SEM hash (de propósito simples).
O back real deve: guardar hash (bcrypt/argon2), usar JWT com expiração,
limitar tentativas de login e chamar o Gemini no lugar de `fake_answer`.

Rodar:  pip install fastapi uvicorn python-multipart
        uvicorn reference_api:app --port 8000
"""
import re
import secrets
from typing import Optional

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel

app = FastAPI(title="LisBOT - API de referência")

LOGIN_RE = re.compile(r"^[a-z0-9_.@]{8,20}$")
MAX_IMAGE = 900 * 1024

USERS: dict[str, dict] = {}   # login -> {id, password}
TOKENS: dict[str, int] = {}   # token -> user_id
CONVS: dict[int, dict] = {}   # id -> {id, owner, title, archived, interactions[]}
IMAGES: dict[str, dict] = {}  # id -> {owner, mime, data}
_next = {"user": 1, "conv": 1}


def sniff(data: bytes) -> Optional[str]:
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def current_user(authorization: Optional[str] = Header(None)) -> int:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401)
    uid = TOKENS.get(authorization[7:])
    if uid is None:
        raise HTTPException(401)
    return uid


def owned(conv_id: int, uid: int) -> dict:
    c = CONVS.get(conv_id)
    if not c or c["owner"] != uid:
        raise HTTPException(404)  # 404 também para conversa de outra pessoa
    return c


def view(c: dict) -> dict:
    return {"id": c["id"], "title": c["title"], "archived": c["archived"]}


class Credentials(BaseModel):
    login: str
    password: str


@app.post("/auth/register", status_code=201)
def register(body: Credentials):
    if not LOGIN_RE.match(body.login) or not (8 <= len(body.password) <= 72):
        raise HTTPException(422)
    if body.login in USERS:
        raise HTTPException(409)
    USERS[body.login] = {"id": _next["user"], "password": body.password}
    _next["user"] += 1
    return {}


@app.post("/auth/login")
def login(body: Credentials):
    u = USERS.get(body.login)
    if not u or u["password"] != body.password:
        raise HTTPException(401)
    token = secrets.token_urlsafe(24)
    TOKENS[token] = u["id"]
    return {"access_token": token, "user_id": u["id"], "login": body.login}


@app.get("/conversations")
def list_conversations(uid: int = Depends(current_user)):
    mine = [c for c in CONVS.values() if c["owner"] == uid]
    return [view(c) for c in sorted(mine, key=lambda c: -c["id"])]


class NewConversation(BaseModel):
    title: str


@app.post("/conversations", status_code=201)
def create_conversation(body: NewConversation, uid: int = Depends(current_user)):
    cid = _next["conv"]
    _next["conv"] += 1
    CONVS[cid] = {"id": cid, "owner": uid, "title": body.title[:100], "archived": False, "interactions": []}
    return view(CONVS[cid])


@app.get("/conversations/{conv_id}")
def get_conversation(conv_id: int, uid: int = Depends(current_user)):
    return view(owned(conv_id, uid))


class Patch(BaseModel):
    title: Optional[str] = None
    archived: Optional[bool] = None


@app.patch("/conversations/{conv_id}")
def patch_conversation(conv_id: int, body: Patch, uid: int = Depends(current_user)):
    c = owned(conv_id, uid)
    if body.title is not None:
        t = body.title.strip()
        if not t or len(t) > 100:
            raise HTTPException(422)
        c["title"] = t
    if body.archived is not None:
        c["archived"] = body.archived
    return view(c)


@app.delete("/conversations/{conv_id}", status_code=204)
def delete_conversation(conv_id: int, uid: int = Depends(current_user)):
    c = owned(conv_id, uid)
    for i in c["interactions"]:
        IMAGES.pop(i["question"].get("image_id") or "", None)
    del CONVS[conv_id]


@app.get("/conversations/{conv_id}/interactions")
def list_interactions(conv_id: int, uid: int = Depends(current_user)):
    return owned(conv_id, uid)["interactions"]


def fake_answer(text: str, has_image: bool) -> str:
    if has_image:
        return "Recebi a imagem (resposta de referência; o Gemini ainda não está ligado)."
    return (
        "Resposta de referência. Exemplo:\n\n```pseudocodigo Soma\n"
        "s ← 0\npara i de 1 até n repita\n  s ← s + i\n```"
    )


@app.post("/conversations/{conv_id}/interactions", status_code=201)
async def send(conv_id: int, request: Request, uid: int = Depends(current_user)):
    c = owned(conv_id, uid)
    ctype = request.headers.get("content-type", "")
    image_id = None
    if ctype.startswith("multipart/form-data"):
        form = await request.form()
        content = str(form.get("content") or "")
        up = form.get("image")
        if up is not None and hasattr(up, "read"):
            data = await up.read()
            mime = sniff(data)  # confere pelos bytes, não pelo cabeçalho
            if not mime or len(data) > MAX_IMAGE or not data:
                raise HTTPException(422)
            image_id = secrets.token_hex(8)
            IMAGES[image_id] = {"owner": uid, "mime": mime, "data": data}
    else:
        content = str((await request.json()).get("content") or "")
    if not content.strip() and not image_id:
        raise HTTPException(422)
    q = {"role": 0, "content": content, "image_id": image_id}
    a = {"role": 1, "content": fake_answer(content, bool(image_id))}
    inter = {"question": q, "answer": a}
    c["interactions"].append(inter)
    return inter


@app.get("/images/{image_id}")
def get_image(image_id: str, uid: int = Depends(current_user)):
    img = IMAGES.get(image_id)
    if not img or img["owner"] != uid:
        raise HTTPException(404)
    return Response(content=img["data"], media_type=img["mime"])


@app.get("/health")
def health():
    return {"status": "ok"}
