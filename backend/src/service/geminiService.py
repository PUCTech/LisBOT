# service/geminiService.py → só fala com a API do Gemini
import os
from pathlib import Path
from dotenv import load_dotenv
from google import genai
from google.genai import types, errors

load_dotenv(Path(__file__).resolve().parents[3] / ".env")

_client = genai.Client(
    http_options=types.HttpOptions(
        timeout=30_000,
        retry_options=types.HttpRetryOptions(attempts=2),
    )
)
MODELOS = [m.strip() for m in os.environ["GEMINI_MODELS"].split(",")]
LOJA_MATERIAL = os.getenv("GEMINI_FILE_SEARCH_STORE")   # preenchido depois de indexar o material


def gerar(conteudo, instrucao: str, usar_material: bool = False) -> str:
    ferramentas = None
    if usar_material and LOJA_MATERIAL:
        ferramentas = [types.Tool(file_search=types.FileSearch(file_search_store_names=[LOJA_MATERIAL]))]

    config = types.GenerateContentConfig(system_instruction=instrucao, tools=ferramentas)

    ultimo_erro = None
    for modelo in MODELOS:
        try:
            return _client.models.generate_content(model=modelo, contents=conteudo, config=config).text
        except errors.ServerError as e:
            ultimo_erro = e    # sobrecarga: tenta o próximo modelo
    raise ultimo_erro