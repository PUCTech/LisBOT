"""
Envia o material preparado para o File Search do Gemini (o RAG gerenciado pelo Google).
Rode UMA vez. Depois, copie o nome do store que aparecer no final para o .env.

Uso (na raiz do projeto, com o .venv ativo):
    python backend/scripts/indexarMaterial.py
"""
import os
import sys
import time
from pathlib import Path

from dotenv import load_dotenv
from google import genai

RAIZ = Path(__file__).resolve().parents[2]
PASTA_MATERIAL = RAIZ / "backend" / "conhecimento" / "material"
load_dotenv(RAIZ / ".env")

if os.getenv("GEMINI_FILE_SEARCH_STORE"):
    sys.exit("Já existe GEMINI_FILE_SEARCH_STORE no .env. Apague essa linha se quiser indexar tudo de novo.")

arquivos = sorted(PASTA_MATERIAL.glob("*.txt"))
if not arquivos:
    sys.exit("Nenhum .txt encontrado. Rode antes: python backend/scripts/prepararMaterial.py")

client = genai.Client()
store = client.file_search_stores.create(config={"display_name": "lisbot-material-professora"})
print(f"Store criado: {store.name}\n")

for i, arquivo in enumerate(arquivos, start=1):
    # passa o arquivo aberto, não o caminho: o SDK quebra com acentos no nome do arquivo
    with open(arquivo, "rb") as f:
        operacao = client.file_search_stores.upload_to_file_search_store(
            file=f,
            file_search_store_name=store.name,
            config={"display_name": arquivo.stem, "mime_type": "text/plain"},
        )
    while not operacao.done:          # a indexação roda no Google; esperamos terminar
        time.sleep(3)
        operacao = client.operations.get(operacao)
    print(f"[{i}/{len(arquivos)}] indexado: {arquivo.stem}")

print("\nPronto! Acrescente esta linha no .env:")
print(f"GEMINI_FILE_SEARCH_STORE={store.name}")
