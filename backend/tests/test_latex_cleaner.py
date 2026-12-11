import pytest

from src.service.latexCleaner import remove_latex


@pytest.mark.parametrize(
    "answer, expected",
    [
        # What the bot actually wrote in the tests
        ("a quantidade $n$ de números", "a quantidade `n` de números"),
        ("Pré-condição: $n \\ge 0$ (ou $n > 0$)", "Pré-condição: `n ≥ 0` (ou `n > 0`)"),
        ("Variável de saída: $qtdPares$ (inteiro).", "Variável de saída: `qtdPares` (inteiro)."),
        ("percorrer de $1$ até $n$?", "percorrer de `1` até `n`?"),
        # Symbols
        ("$s \\leftarrow s + i$", "`s ← s + i`"),
        ("$a \\neq b$ e $x \\leq 10$", "`a ≠ b` e `x ≤ 10`"),
        ("$n \\bmod 2 = 0$", "`n MOD 2 = 0`"),
        ("$\\frac{n}{2}$ e $x^{2}$", "`n/2` e `x^2`"),
        ("$\\text{media} = \\frac{s}{n}$", "`media = s/n`"),
        ("$\\lfloor n/2 \\rfloor$", "`⌊ n/2 ⌋`"),
        # Other delimiters
        ("o esforço é \\(n^2\\)", "o esforço é `n^2`"),
        ("Fórmula:\n$$\n s = \\sum_{i=1}^{n} i\n$$", "Fórmula:\n`s = Σ_i=1^n i`"),
    ],
)
def test_formulas_become_inline_code_with_plain_symbols(answer, expected):
    assert remove_latex(answer) == expected


@pytest.mark.parametrize(
    "answer",
    [
        "Uma nota de R$ 50 e outra de R$ 20.",
        "notas de P$ 5 e P$ 3",
        "custa $5 e $10",                     # money with $ in front
        "US$100 ou R$200",
        "sem fórmula nenhuma",
        "o valor `$x$` em código fica",       # inline code is not touched
        "```pseudocodigo\nescreva(\"$n$\");\n```",  # nor a code block
    ],
)
def test_money_and_code_are_left_alone(answer):
    assert remove_latex(answer) == answer


def test_only_the_prose_around_a_code_block_changes():
    answer = "Leia $n$:\n```pseudocodigo\nleia(n);  // $n$ aqui fica\n```\nDepois $n \\ge 1$."
    assert remove_latex(answer) == (
        "Leia `n`:\n```pseudocodigo\nleia(n);  // $n$ aqui fica\n```\nDepois `n ≥ 1`."
    )
