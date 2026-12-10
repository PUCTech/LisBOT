// Interpretação do pseudocódigo enviado pela IA.
//
// CONTRATO (combinar com o back-end / prompt do Gemini):
//   - O pseudocódigo vem num bloco cercado com a linguagem "pseudocodigo".
//   - O texto após a linguagem é o RÓTULO do cartão (opcional):
//         ```pseudocodigo pré-teste
//   - Blocos aninhados são indicados por INDENTAÇÃO (2 espaços por nível). O
//     pseudocódigo da disciplina NÃO usa palavras de fechamento (fimse,
//     fimenquanto, fimpara): a caixa ou a indentação já delimita o bloco.
//     Quais blocos ganham caixa está explicado na seção 1.
//   - Estilo da disciplina: `para k de 1 até n repita`, `se ... então`,
//     atribuição com ←, leia(...) / imprima(...), `(passo -1)`.

export const PSEUDOCODE_LANGUAGES = [
  "pseudocodigo",
  "pseudocódigo",
  "portugol",
  "visualg",
];

// ---------- 1. Estrutura: texto -> árvore de linhas ----------
//
// Cada linha "possui" as linhas mais indentadas que vêm logo abaixo dela (o
// bloco de um `para`, `enquanto`, `se` etc.). O desenho segue os slides da
// disciplina (ver PseudoCodeBlock.tsx):
//   - o corpo do algoritmo, abaixo da linha `nome( )`, fica numa caixa sólida;
//   - o bloco de uma repetição ou seleção só ganha caixa (tracejada) quando
//     tem MAIS DE UM comando; com um comando só, fica apenas indentado;
//   - seleção com um comando em cada ramo fica em linha, com o `senão`
//     alinhado embaixo do `então`:
//         se (A[i] = y) então p ← i;
//                       senão i ← i + 1;

export type CodeLine = {
  text: string;
  children: CodeLine[];
  /** Havia uma linha em branco antes desta. */
  blankBefore: boolean;
  /** Recuo extra, em caracteres: `senão` em linha, alinhado embaixo do `então`. */
  align?: number;
};

export type BlockStyle = "body" | "box" | "indent";

const TAB_WIDTH = 4;

function indentOf(line: string): number {
  let width = 0;
  for (const ch of line) {
    if (ch === " ") width += 1;
    else if (ch === "\t") width += TAB_WIDTH;
    else break;
  }
  return width;
}

/** `se (A[i] = y) então p ← i;`: o comando do ramo está na mesma linha. */
const INLINE_THEN = /^se\b.*\bent[ãa]o\s+\S/i;
const ELSE = /^sen[ãa]o\b/i;
const THEN_ALONE = /^se\b.*\bent[ãa]o$/i;
const ELSE_ALONE = /^sen[ãa]o$/i;
const THEN_WORD = /\bent[ãa]o\b/i;

function parseLines(source: string): CodeLine[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const filled = lines.filter((l) => l.trim());
  if (filled.length === 0) return [];

  const base = Math.min(...filled.map(indentOf));
  const roots: CodeLine[] = [];
  const open: { indent: number; line: CodeLine }[] = [];
  let blank = false;

  for (const raw of lines) {
    if (!raw.trim()) {
      blank = roots.length > 0;
      continue;
    }
    const indent = indentOf(raw) - base;
    while (open.length && open[open.length - 1].indent >= indent) open.pop();
    const line: CodeLine = { text: raw.trim(), children: [], blankBefore: blank };

    // `senão` de um ramo em linha: a IA o indenta só para alinhar embaixo do
    // `então`. Ele pertence ao lado do seu `se`, não dentro dele, e o
    // alinhamento é calculado aqui em vez de confiar nos espaços da IA.
    const above = open[open.length - 1];
    if (above && ELSE.test(line.text) && INLINE_THEN.test(above.line.text)) {
      line.align = above.line.text.search(THEN_WORD);
      open.pop();
    }
    (open.length ? open[open.length - 1].line.children : roots).push(line);
    open.push({ indent, line });
    blank = false;
  }
  return roots;
}

/** `senão` e `até que` fecham o `se` / `repita` de cima: não são comandos. */
const CONTINUATION = /^(sen[ãa]o|at[ée]\s+que)\b/i;

/**
 * Quantos comandos um bloco tem: um bloco aninhado conta como um comando, e uma
 * linha como `R ← M MOD N;  B ← N;` conta uma vez por `;`.
 */
function commandCount(lines: CodeLine[]): number {
  return lines.reduce((total, line) => {
    if (CONTINUATION.test(line.text)) return total;
    if (line.children.length > 0) return total + 1;
    return total + Math.max(1, line.text.split(";").filter((part) => part.trim()).length);
  }, 0);
}

const isSingleCommand = (line: CodeLine) =>
  line.children.length === 0 && commandCount([line]) === 1;

/**
 * Mostra os ramos de um comando só como a disciplina escreve, seja qual for a
 * forma que a IA usou. Se algum ramo tem mais de um comando, os dois ficam em bloco.
 */
function inlineBranches(lines: CodeLine[]): CodeLine[] {
  const result: CodeLine[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = { ...lines[i], children: inlineBranches(lines[i].children) };
    const raw = lines[i + 1];
    const next = raw && { ...raw, children: inlineBranches(raw.children) };
    const thenSimple =
      THEN_ALONE.test(line.text) && line.children.length === 1 && isSingleCommand(line.children[0]);

    if (thenSimple && next && ELSE_ALONE.test(next.text)) {
      if (next.children.length === 1 && isSingleCommand(next.children[0])) {
        const se = { ...line, text: `${line.text} ${line.children[0].text}`, children: [] };
        result.push(se, {
          ...next,
          text: `${next.text} ${next.children[0].text}`,
          children: [],
          align: se.text.search(THEN_WORD),
        });
        i++;
        continue;
      }
    } else if (thenSimple) {
      result.push({ ...line, text: `${line.text} ${line.children[0].text}`, children: [] });
      continue;
    }
    result.push(line);
  }
  return result;
}

export function parseBlocks(source: string): CodeLine[] {
  return inlineBranches(parseLines(source));
}

const BLOCK_KEYWORDS = /^(leia|imprima|escreva|se|sen[ãa]o|enquanto|para|repita|caso|at[ée])\b/i;

/** `calcularMDC( )` ou `buscaSequencial(A, y, p)`: a linha de onde pende o corpo. */
function isBodyHeader(text: string): boolean {
  return /^[\p{L}_][\p{L}\p{N}_]*\s*\([^()]*\)\s*;?$/u.test(text) && !BLOCK_KEYWORDS.test(text);
}

/** Como desenhar o bloco abaixo de `line`. */
export function blockStyle(line: CodeLine, nested: boolean): BlockStyle {
  if (!nested && isBodyHeader(line.text)) return "body";
  return commandCount(line.children) > 1 ? "box" : "indent";
}

// ---------- 2. Destaque: linha -> trechos coloridos ----------

export type TokenKind = "keyword" | "placeholder" | "comment" | "string" | "text";
export type Token = { kind: TokenKind; text: string };

// Palavras-chave em formato de expressão regular (as de várias palavras
// usam \s+). Ordenadas da maior para a menor, para "fimse" vencer "fim".
const KEYWORDS = [
  "algoritmo", "fimalgoritmo", "fim_algoritmo", "var", "const", "constante",
  "inicio", "início", "fim",
  "se", "então", "entao", "senão", "senao", "fimse", "fim_se",
  "enquanto", "faça", "faca", "fimenquanto", "fim_enquanto",
  "repita", "até\\s+que", "ate\\s+que",
  "para", "de", "até", "ate", "passo", "fimpara", "fim_para",
  "escolha", "caso", "outrocaso", "fimescolha",
  "função", "funcao", "procedimento", "fimfuncao", "fimfunção", "fimprocedimento",
  "retorne", "retorna", "interrompa",
  "leia", "escreva", "escreval", "imprima",
  "inteiro", "real", "caractere", "caracter", "logico", "lógico",
  "vetor", "matriz", "lista", "registro", "tipo",
  "e", "ou", "xou", "não", "nao", "mod", "div",
  "verdadeiro", "falso",
].sort((a, b) => b.length - a.length);

// Ordem importa: comentário e texto entre aspas vêm antes, para que palavras
// dentro deles não sejam destacadas. O marcador <algo> exige letra logo após
// "<", assim "a < b" (comparação) não é confundido com marcador.
const TOKEN_RE = new RegExp(
  [
    `(?<comment>//.*$)`,
    `(?<string>"[^"\\n]*"|'[^'\\n]*')`,
    `(?<placeholder><[\\p{L}_][\\p{L}\\p{N}_ ]*>)`,
    `(?<keyword>(?<![\\p{L}\\p{N}_])(?:${KEYWORDS.join("|")})(?![\\p{L}\\p{N}_]))`,
  ].join("|"),
  "giu",
);

export function tokenize(line: string): Token[] {
  const tokens: Token[] = [];
  let last = 0;

  for (const m of line.matchAll(TOKEN_RE)) {
    const start = m.index ?? 0;
    if (start > last) tokens.push({ kind: "text", text: line.slice(last, start) });
    const kind = (Object.keys(m.groups ?? {}).find((k) => m.groups?.[k]) ??
      "text") as TokenKind;
    tokens.push({ kind, text: m[0] });
    last = start + m[0].length;
  }
  if (last < line.length) tokens.push({ kind: "text", text: line.slice(last) });
  return tokens;
}
