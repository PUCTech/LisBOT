"""
Converte os PDFs do material da disciplina em arquivos .txt prontos para o RAG.

Por que existe: os slides usam a fonte "Symbol" para a notação do pseudocódigo.
Na extração de texto, símbolos como a seta de atribuição viram caracteres ilegíveis.
Este script troca cada um pelo símbolo certo.

Uso (na raiz do projeto, com o .venv ativo):
    python backend/scripts/prepararMaterial.py
"""
import re
from collections import Counter
from pathlib import Path

from pypdf import PdfReader

BACKEND = Path(__file__).resolve().parents[1]
PASTA_PDFS = BACKEND / "conhecimento" / "pdfs"
PASTA_SAIDA = BACKEND / "conhecimento" / "material"

# Código do caractere ilegível (fonte Symbol) -> símbolo correto
SIMBOLOS = {
    0xF0AC: "←", 0xF0AE: "→", 0xF0DB: "⇔", 0xF0DE: "⇒",
    0xF0B9: "≠", 0xF0A3: "≤", 0xF0B3: "≥", 0xF0BB: "≈", 0xF03C: "<", 0xF03E: ">",
    0xF0B4: "×", 0xF0B8: "÷", 0xF02A: "*", 0xF02F: "/", 0xF0B1: "±", 0xF0D6: "√",
    0xF0A5: "∞", 0xF0E5: "∑", 0xF0D9: "∧", 0xF0DA: "∨",
    0xF0CE: "∈", 0xF04E: "ℕ", 0xF0C2: "ℝ", 0xF05A: "ℤ",
    0xF057: "Ω", 0xF051: "Θ", 0xF071: "θ", 0xF070: "π", 0xF06D: "μ",
    # pedaços de parênteses e colchetes grandes (fórmulas)
    0xF0E6: "(", 0xF0E7: "(", 0xF0E8: "(", 0xF0F6: ")", 0xF0F7: ")", 0xF0F8: ")",
    0xF0E9: "[", 0xF0EA: "[", 0xF0EB: "[", 0xF0F9: "]", 0xF0FA: "]", 0xF0FB: "]",
}


def nome_legivel(nome: str) -> str:
    """Corrige nomes que vieram do ZIP assim: 'sele#U00e7#U00e3o' -> 'seleção'."""
    return re.sub(r"#U([0-9a-fA-F]{4})", lambda m: chr(int(m.group(1), 16)), nome)


def extrair(pdf: Path) -> str:
    paginas = []
    for i, pagina in enumerate(PdfReader(pdf).pages, start=1):
        texto = (pagina.extract_text() or "").translate(SIMBOLOS)
        paginas.append(f"--- página {i} ---\n{texto.strip()}")
    return "\n\n".join(paginas)


def main():
    PASTA_SAIDA.mkdir(parents=True, exist_ok=True)
    nao_mapeados = Counter()
    pdfs = sorted(PASTA_PDFS.rglob("*.pdf"))

    for pdf in pdfs:
        disciplina = nome_legivel(pdf.parent.name)
        titulo = nome_legivel(pdf.stem)
        texto = extrair(pdf)
        nao_mapeados.update(c for c in texto if 0xE000 <= ord(c) <= 0xF8FF)

        # Sem o nome de quem dá a disciplina: o bot não deve citá-lo (ver metodologia.md).
        cabecalho = f"Disciplina: {disciplina}\nMaterial: {titulo}\n\n"
        destino = PASTA_SAIDA / f"{disciplina} - {titulo}.txt"
        destino.write_text(cabecalho + texto, encoding="utf-8")
        print(f"ok  {destino.name}")

    print(f"\n{len(pdfs)} arquivos gerados em {PASTA_SAIDA}")
    if nao_mapeados:
        print("Símbolos ainda sem tradução:", {hex(ord(c)): n for c, n in nao_mapeados.items()})


if __name__ == "__main__":
    main()
