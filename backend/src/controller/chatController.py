from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from google.genai import errors
from MessageDomain import Message, MessageRole   # mesmo estilo de import do código existente
from service import chatService

router = APIRouter(prefix="/chat", tags=["chat"])


class PerguntaIn(BaseModel):
    texto: str


@router.post("/perguntar", response_model=Message)
def perguntar(body: PerguntaIn) -> Message:
    try:
        resposta = chatService.responder(body.texto)
    except errors.ServerError:
        # problema do lado do Google (sobrecarga, instabilidade)
        raise HTTPException(503, "O Gemini está sobrecarregado agora. Tente de novo em alguns segundos.")
    except errors.ClientError as e:
        # problema na NOSSA chamada (chave inválida, modelo errado, limite de uso)
        raise HTTPException(502, f"Erro na chamada ao Gemini: {e.message}")
    return Message(role=MessageRole.MODEL, content=resposta)