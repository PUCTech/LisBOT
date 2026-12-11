import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { Conversation } from "@/types/conversation";
import type { Message } from "@/types/message";
import { ApiError } from "./http";

// "BANCO" SIMULADO, em memória do servidor. Só é usado com USE_MOCKS=true.
// Some quando o servidor reinicia, e pode ser apagado depois de conectar o back.

type MockUser = { id: number; login: string; passwordHash: string };
/** No banco simulado, cada conversa pertence a um usuário. */
type OwnedConversation = Conversation & { userId: number };

type Db = {
  users: MockUser[];
  nextUserId: number;
  /** Imagens enviadas no modo simulado (somem ao reiniciar o servidor). */
  images: Record<string, { userId: number; mime: string; data: Uint8Array }>;
  nextImageId: number;
  conversations: OwnedConversation[];
  messages: Record<number, Message[]>;
  nextConversationId: number;
};

const g = globalThis as typeof globalThis & { __lisbotMockDb?: Db };

function seed(): Db {
  return {
    // Usuário de demonstração, dono das conversas de exemplo.
    users: [{ id: 1, login: "lisbot.demo", passwordHash: hashPassword("lisbot1234") }],
    nextUserId: 2,
    images: {},
    nextImageId: 1,
    conversations: [
      { id: 1, title: "Estruturas de repetição", archived: false, userId: 1 },
      { id: 2, title: "Diferença entre enquanto e repita", archived: false, userId: 1 },
      { id: 3, title: "Busca binária passo a passo", archived: false, userId: 1 },
      { id: 4, title: "Ordenação por bolha", archived: false, userId: 1 },
      { id: 5, title: "Vetores e matrizes", archived: false, userId: 1 },
      { id: 6, title: "Funções e procedimentos", archived: false, userId: 1 },
      { id: 7, title: "Recursão: fatorial e Fibonacci", archived: false, userId: 1 },
      { id: 8, title: "Exercício antigo (arquivado)", archived: true, userId: 1 },
    ],
    nextConversationId: 9,
    messages: {
      1: [
        { id: 1, role: "user", content: "Me mostre um exemplo de **para** com um **se** dentro." },
        {
          id: 2,
          role: "model",
          content: `Claro! Este algoritmo percorre os números de 1 a 10 e diz se cada um é par ou ímpar. Repare que cada bloco aninhado fica numa caixa dentro da outra:

\`\`\`pseudocodigo contagem de pares
// percorre de 1 a 10
para i de 1 até 10 repita
    se i mod 2 = 0 então
        escreva(i, " é par")
    senão
        escreva(i, " é ímpar")
\`\`\`

O operador \`mod\` devolve o resto da divisão: se o resto por 2 é zero, o número é par.`,
        },
      ],
      2: [
        { id: 1, role: "user", content: "Qual a diferença entre **enquanto** e **repita … até que**?" },
        {
          id: 2,
          role: "model",
          content: `Os dois repetem um bloco, mas testam a condição em momentos diferentes. **enquanto** é um laço de *pré-teste*: a condição é verificada antes de cada execução, então o bloco pode nunca rodar. **repita … até que** é um laço de *pós-teste*: o bloco roda primeiro, então executa **pelo menos uma vez**.

\`\`\`pseudocodigo pré-teste
enquanto <condição> faça
    <bloco>
\`\`\`

\`\`\`pseudocodigo pós-teste
repita
    <bloco>
até que <condição>
\`\`\`

Repare também na regra de parada:

- \`enquanto\` continua **enquanto** a condição for verdadeira;
- \`repita\` continua **até que** a condição se torne verdadeira.

As caixas delimitam o \`<bloco>\`, como as chaves em outras linguagens.`,
        },
      ],
      3: [
        { id: 1, role: "user", content: "Como funciona a busca binária?" },
        {
          id: 2,
          role: "model",
          content: `A busca binária encontra um valor num vetor **já ordenado**, descartando metade das posições a cada passo:

1. Compare o valor buscado com o elemento do **meio**.
2. Se for igual, acabou.
3. Se for menor, repita a busca na metade da **esquerda**; se for maior, na da **direita**.

Por dividir o problema ao meio, ela faz no máximo cerca de log₂(n) comparações.`,
        },
        { id: 3, role: "user", content: "E se o vetor não estiver ordenado?" },
        {
          id: 4,
          role: "model",
          content:
            "Aí ela **não funciona**: a ideia de descartar metade depende da ordem. Você precisa ordenar antes ou usar a busca sequencial.",
        },
      ],
    },
  };
}

export function mockDb(): Db {
  return (g.__lisbotMockDb ??= seed());
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Título da conversa = começo da primeira pergunta. */
export function makeTitle(content: string): string {
  const oneLine = content.replace(/\s+/g, " ").trim();
  return oneLine.length <= 60 ? oneLine : `${oneLine.slice(0, 57).trimEnd()}…`;
}

// ---------- Respostas simuladas (no estilo da disciplina) ----------

const INSERIR = `Para inserir numa posição \`k\`, primeiro verificamos se \`k\` é válida, depois **abrimos espaço** copiando os itens para a direita (do último para \`k\`, com passo negativo) e só então copiamos o novo item:

\`\`\`pseudocodigo inserirPos
inserirPos(A, y, k)
    se (k > 0) e (k ≤ nA + 1) então
        se (k ≤ nA) então
            para j de nA até k (passo -1) repita
                A[j + 1] ← A[j]
        A[k] ← y
        nA ← nA + 1
\`\`\`

O passo negativo evita sobrescrever itens que ainda não foram copiados.`;

const REMOVER = `Para remover da posição \`k\`, **deslocamos para a esquerda** os itens que estão depois dela e depois atualizamos o tamanho:

\`\`\`pseudocodigo removerPos
removerPos(A, k)
    se (k > 0) e (k ≤ nA) então
        se (k < nA) então
            para j de k + 1 até nA repita
                A[j - 1] ← A[j]
        nA ← nA - 1
\`\`\`

Se \`k\` for a última posição, basta diminuir \`nA\`.`;

const ESFORCO = `Contamos as **operações aritméticas**. Neste algoritmo, o controle do laço custa 1 incremento por volta e o corpo tem 2 operações:

\`\`\`pseudocodigo EX3
EX3()
    leia(n)
    S ← 1
    para k de 1 até n repita
        w ← 2 x k
        S ← S + 1
    imprima(S)
\`\`\`

Como o laço roda \`n\` vezes: **EC(n) = n × 2 + n = 3n**.`;

const REPITA = `Os dois repetem um bloco, mas testam a condição em momentos diferentes: **enquanto** testa **antes** (o bloco pode nunca rodar) e **repita … até que** testa **depois** (roda pelo menos uma vez).

\`\`\`pseudocodigo pré-teste
enquanto <condição> faça
    <bloco>
\`\`\`

\`\`\`pseudocodigo pós-teste
repita
    <bloco>
até que <condição>
\`\`\``;

export function mockReply(question: string): string {
  const q = question.toLowerCase();
  if (/inser/.test(q)) return INSERIR;
  if (/remov|remo[çc]/.test(q)) return REMOVER;
  if (/esfor|complexid|contar|opera[çc]/.test(q)) return ESFORCO;
  if (/enquanto|repita/.test(q)) return REPITA;
  const quoted = question
    .trim()
    .split("\n")
    .map((l) => `> ${l}`)
    .join("\n");
  return `Esta é uma **resposta simulada**: o LisBOT ainda não está conectado ao back-end.\n\nVocê perguntou:\n\n${quoted}\n\nPara ver um bloco de pseudocódigo, pergunte sobre *inserir*, *remover* ou *esforço computacional*. Para testar o erro de envio, inclua \`#erro\` na mensagem.`;
}

/** Simula o POST de uma pergunta: cria a conversa se preciso e devolve a resposta. */
export async function mockSend(
  userId: number,
  conversationId: number | null,
  content: string,
  image?: { bytes: Uint8Array; mime: string },
  /** Se informada, gera a resposta (ex.: o back-end real) no lugar do texto simulado. */
  getAnswer?: () => Promise<string>,
): Promise<{ conversationId: number; answer: string }> {
  if (!getAnswer) await delay(900);
  if (/#erro/i.test(content)) throw new ApiError("Falha simulada (a mensagem contém #erro).");

  const db = mockDb();
  // Confere o dono ANTES de gastar uma chamada ao Gemini.
  if (conversationId !== null && !db.conversations.some((c) => c.id === conversationId && c.userId === userId)) {
    throw new ApiError("Conversa não encontrada.", 404);
  }
  // A resposta vem antes de gravar: se o Gemini falhar, nada fica pela metade.
  const answer = getAnswer ? await getAnswer() : image ? mockImageReply(content, image) : mockReply(content);

  let id = conversationId;
  if (id === null) {
    id = db.nextConversationId++;
    db.conversations.unshift({
      id,
      title: makeTitle(content || "Imagem"),
      archived: false,
      userId,
    });
    db.messages[id] = [];
  }

  const list = (db.messages[id] ??= []);
  let imageId: string | undefined;
  if (image) {
    imageId = `img${db.nextImageId++}`;
    db.images[imageId] = { userId, mime: image.mime, data: image.bytes };
  }
  const next = list.length + 1;
  list.push(
    {
      id: next,
      role: "user",
      content,
      ...(imageId ? { image: { src: `/imagens/${imageId}` } } : {}),
    },
    { id: next + 1, role: "model", content: answer },
  );
  return { conversationId: id, answer };
}

// ---------- Leitura por usuário (nunca devolve dados de outra pessoa) ----------

const publicConversation = ({ id, title, archived }: OwnedConversation): Conversation => ({
  id,
  title,
  archived,
});

/** Todas as conversas do usuário, inclusive as arquivadas (a tela separa as duas listas). */
export function mockConversationsOf(userId: number): Conversation[] {
  return mockDb()
    .conversations.filter((c) => c.userId === userId)
    .map(publicConversation);
}

/** Renomeia e/ou arquiva. Devolve false se não existe ou é de outra pessoa. */
export function mockUpdateConversation(
  userId: number,
  id: number,
  patch: { title?: string; archived?: boolean },
): boolean {
  const c = mockDb().conversations.find((x) => x.id === id && x.userId === userId);
  if (!c) return false;
  if (patch.title !== undefined) c.title = patch.title;
  if (patch.archived !== undefined) c.archived = patch.archived;
  return true;
}

export function mockDeleteConversation(userId: number, id: number): boolean {
  const db = mockDb();
  const index = db.conversations.findIndex((x) => x.id === id && x.userId === userId);
  if (index === -1) return false;
  db.conversations.splice(index, 1);
  delete db.messages[id];
  return true;
}

export function mockConversationOf(userId: number, id: number): Conversation | undefined {
  const c = mockDb().conversations.find((x) => x.id === id && x.userId === userId);
  return c && publicConversation(c);
}

export function mockMessagesOf(userId: number, id: number): Message[] {
  return mockConversationOf(userId, id) ? (mockDb().messages[id] ?? []) : [];
}

// ---------- Contas simuladas ----------
// Senhas com scrypt + sal aleatório, como se faria de verdade (nunca em texto puro).

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

function checkPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  const expected = Buffer.from(hash, "hex");
  const actual = scryptSync(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// Hash descartável: gasta o mesmo tempo quando o login não existe, para não
// revelar (pelo tempo de resposta) quais logins estão cadastrados.
let dummyHash: string | undefined;

export function mockRegister(login: string, password: string): void {
  const db = mockDb();
  if (db.users.some((u) => u.login === login)) {
    throw new ApiError("Este login já está em uso.", 409);
  }
  db.users.push({ id: db.nextUserId++, login, passwordHash: hashPassword(password) });
}

export function mockLogin(
  login: string,
  password: string,
): { userId: number; login: string } | null {
  const user = mockDb().users.find((u) => u.login === login);
  if (!user) {
    checkPassword(password, (dummyHash ??= hashPassword("senha-descartavel")));
    return null;
  }
  return checkPassword(password, user.passwordHash) ? { userId: user.id, login: user.login } : null;
}

/** Imagem de uma conversa, só se for do usuário (senão, como se não existisse). */
export function mockImageOf(
  userId: number,
  imageId: string,
): { mime: string; data: Uint8Array } | undefined {
  const img = mockDb().images[imageId];
  return img && img.userId === userId ? { mime: img.mime, data: img.data } : undefined;
}

function mockImageReply(question: string, image: { bytes: Uint8Array; mime: string }): string {
  const kb = Math.max(1, Math.round(image.bytes.length / 1024));
  const about = question.trim()
    ? `\n\nSobre a sua pergunta:\n\n${question
        .trim()
        .split("\n")
        .map((l) => `> ${l}`)
        .join("\n")}`
    : "";
  const kind = image.mime === "application/pdf" ? "o seu PDF" : `a sua imagem (${image.mime.replace("image/", "").toUpperCase()})`;
  return `Esta é uma **resposta simulada**: recebi ${kind}, com ${kb} KB, mas o LisBOT ainda não está conectado ao back-end e ao Gemini, que é quem vai ler fotos de pseudocódigo ou de exercícios.${about}`;
}
