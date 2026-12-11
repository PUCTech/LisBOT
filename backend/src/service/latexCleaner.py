"""Turns the LaTeX that Gemini sometimes writes ($n$, $n \\ge 0$) into text the chat can show.

The prompt already asks for no LaTeX, but the smaller models ignore it now and then, and the
chat (Markdown, no math renderer) shows the dollar signs and backslashes as they are. Each
formula becomes inline code with plain symbols: `$n \\ge 0$` -> `n ≥ 0`. Code blocks and inline
code are left alone, and money such as "R$ 50" or "P$ 5" is not taken for a formula.
"""
import re

# Commands with a plain-text symbol. Longer names come first so `\leq` isn't read as `\le` + "q".
_SYMBOLS = {
    "leftarrow": "←", "gets": "←", "rightarrow": "→", "to": "→",
    "Leftarrow": "⇐", "Rightarrow": "⇒", "leftrightarrow": "↔", "Leftrightarrow": "⇔",
    "geq": "≥", "ge": "≥", "leq": "≤", "le": "≤", "neq": "≠", "ne": "≠",
    "times": "×", "cdot": "·", "div": "÷", "pm": "±", "approx": "≈", "equiv": "≡",
    "infty": "∞", "sum": "Σ", "prod": "Π", "in": "∈", "notin": "∉",
    "lfloor": "⌊", "rfloor": "⌋", "lceil": "⌈", "rceil": "⌉",
    "land": "e", "wedge": "e", "lor": "ou", "vee": "ou", "neg": "não ", "lnot": "não ",
    "mod": " MOD ", "bmod": " MOD ", "log": "log", "ldots": "…", "dots": "…", "cdots": "…",
    "quad": " ", "qquad": " ", "left": "", "right": "",
}

# A formula between single dollars: the opening $ isn't glued to a letter or digit (R$, P$, US$)
# and isn't followed by a space; the closing $ isn't preceded by a space nor followed by a digit.
_INLINE_DOLLAR = re.compile(r"(?<![\w$\\])\$(?=[^\s$])([^$\n]+?)(?<=[^\s$\\])\$(?![\w$])")
_DISPLAY_DOLLAR = re.compile(r"\$\$(.+?)\$\$", re.DOTALL)
_PAREN = re.compile(r"\\\((.+?)\\\)", re.DOTALL)
_BRACKET = re.compile(r"\\\[(.+?)\\\]", re.DOTALL)

# Fenced code blocks and inline code are never touched.
_CODE = re.compile(r"(```.*?```|`[^`\n]*`)", re.DOTALL)


def _plain(formula: str) -> str:
    """The formula's text with plain symbols instead of LaTeX commands."""
    text = formula.strip()
    # \text{...}, \mathrm{...}, \textbf{...} and friends keep only their content.
    text = re.sub(r"\\(?:text|textbf|textit|mathrm|mathbf|mathit|operatorname)\{([^{}]*)\}", r"\1", text)
    text = re.sub(r"\\frac\{([^{}]*)\}\{([^{}]*)\}", r"\1/\2", text)
    text = re.sub(r"\\sqrt\{([^{}]*)\}", r"√(\1)", text)
    text = re.sub(r"\\([a-zA-Z]+)", lambda m: _SYMBOLS.get(m.group(1), m.group(1)), text)
    text = re.sub(r"\\([{}%_&#$])", r"\1", text)      # \{ \% \_ ...
    text = re.sub(r"\\[,;:! ]", " ", text)            # LaTeX spacing
    text = re.sub(r"([\^_])\{([^{}]*)\}", r"\1\2", text)  # x^{2} -> x^2
    text = text.replace("{", "").replace("}", "")
    return re.sub(r"[ \t]{2,}", " ", text).strip()


def _as_code(formula: str) -> str:
    plain = _plain(formula)
    if not plain:
        return ""
    # A backtick inside would break the inline code: then it goes as plain text.
    return plain if "`" in plain else f"`{plain}`"


def _clean_prose(text: str) -> str:
    text = _DISPLAY_DOLLAR.sub(lambda m: _as_code(" ".join(m.group(1).split())), text)
    text = _BRACKET.sub(lambda m: _as_code(" ".join(m.group(1).split())), text)
    text = _PAREN.sub(lambda m: _as_code(m.group(1)), text)
    return _INLINE_DOLLAR.sub(lambda m: _as_code(m.group(1)), text)


def remove_latex(answer: str) -> str:
    """The answer with every LaTeX formula outside code turned into inline code with plain symbols."""
    if "$" not in answer and "\\(" not in answer and "\\[" not in answer:
        return answer
    parts = _CODE.split(answer)
    # split() with one group alternates: prose, code, prose, code, ...
    return "".join(part if i % 2 else _clean_prose(part) for i, part in enumerate(parts))
