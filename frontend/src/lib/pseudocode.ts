// Interpretação do pseudocódigo enviado pela IA.
//
// CONTRATO (combinar com o back-end / prompt do Gemini):
//   - O pseudocódigo vem num bloco cercado com a linguagem "pseudocodigo".
//   - O texto após a linguagem é o RÓTULO do cartão (opcional):
//         ```pseudocodigo pré-teste
//   - Blocos aninhados são indicados por INDENTAÇÃO. Cada nível mais
//     indentado vira uma caixa. O pseudocódigo da disciplina NÃO usa palavras
//     de fechamento (fimse, fimenquanto, fimpara): a caixa já delimita o bloco.
//   - Estilo da disciplina: `para k de 1 até n repita`, `se ... então`,
//     atribuição com ←, leia(...) / imprima(...), `(passo -1)`.

export const PSEUDOCODE_LANGUAGES = [
  "pseudocodigo",
  "pseudocódigo",
  "portugol",
  "visualg",
];

// ---------- 1. Estrutura: texto -> árvore de linhas e caixas ----------

export type CodeLine = { kind: "line"; text: string };
export type CodeBlock = { kind: "block"; children: CodeNode[] };
export type CodeNode = CodeLine | CodeBlock;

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

export function parseBlocks(source: string): CodeNode[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (lines.length === 0) return [];

  const base = Math.min(...lines.filter((l) => l.trim()).map(indentOf));
  const root: CodeBlock = { kind: "block", children: [] };
  const stack: { indent: number; block: CodeBlock }[] = [
    { indent: base, block: root },
  ];
  const top = () => stack[stack.length - 1];
  let pendingBlank = false;

  for (const raw of lines) {
    if (!raw.trim()) {
      pendingBlank = true;
      continue;
    }
    const indent = indentOf(raw);

    // Voltou para fora de uma ou mais caixas.
    while (stack.length > 1 && indent < top().indent) stack.pop();

    // Entrou numa caixa nova.
    if (indent > top().indent) {
      const block: CodeBlock = { kind: "block", children: [] };
      top().block.children.push(block);
      stack.push({ indent, block });
    }

    // Linha em branco só vale entre linhas da mesma caixa.
    if (pendingBlank && top().block.children.length > 0) {
      top().block.children.push({ kind: "line", text: "" });
    }
    pendingBlank = false;

    top().block.children.push({ kind: "line", text: raw.trim() });
  }

  return root.children;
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
