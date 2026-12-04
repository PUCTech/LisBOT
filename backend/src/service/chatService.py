# service/chatService.py → regras do LisBOT
from pathlib import Path
from service import geminiService

PASTA_CONHECIMENTO = Path(__file__).resolve().parents[2] / "conhecimento"
METODOLOGIA = (PASTA_CONHECIMENTO / "metodologia.md").read_text(encoding="utf-8")


def responder(texto: str) -> str:
    return geminiService.gerar(texto, METODOLOGIA, usar_material=True)