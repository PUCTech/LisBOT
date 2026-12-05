#!/usr/bin/env node
// Verifica se um back-end FastAPI cumpre o contrato que o front espera
// (src/lib/api/README.md). Sem dependências: precisa só do Node 18+.
//
//   node scripts/check-backend.mjs http://localhost:8000
//
// ATENÇÃO: cria dois usuários de teste (login aleatório) e conversas nesse
// back. Use um banco de desenvolvimento, nunca o de produção.

const BASE = (process.argv[2] ?? process.env.API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

let passed = 0;
const failures = [];

async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  \u2713 ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`  \u2717 ${name}\n      ${e.message}`);
  }
}
const ok = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
const isNotFound = (s) => s === 404 || s === 403;

async function call(method, path, { token, json, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let body;
  if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  } else if (form) body = form;
  const res = await fetch(BASE + path, { method, headers, body, signal: AbortSignal.timeout(30000) });
  let data = null;
  const type = res.headers.get("content-type") ?? "";
  if (type.includes("json")) data = await res.json().catch(() => null);
  return { status: res.status, data, res };
}

const rnd = () => Math.random().toString(36).slice(2, 8);
const makeUser = async (tag) => {
  const login = `t${tag}${rnd()}`.slice(0, 16) + "_x"; // 8 a 20 caracteres de a-z0-9_.@
  const password = "senha-de-teste-123";
  const reg = await call("POST", "/auth/register", { json: { login, password } });
  ok(reg.status === 201 || reg.status === 200, `POST /auth/register devolveu ${reg.status} (esperado 201)`);
  const log = await call("POST", "/auth/login", { json: { login, password } });
  ok(log.status === 200, `POST /auth/login devolveu ${log.status} (esperado 200)`);
  ok(typeof log.data?.access_token === "string", "login sem `access_token`");
  ok(Number.isInteger(log.data?.user_id), "login sem `user_id` (inteiro)");
  ok(typeof log.data?.login === "string", "login sem `login`");
  return { login, password, token: log.data.access_token };
};

console.log(`Verificando ${BASE}\n`);

let A, B, conv;

console.log("Autenticação");
await check("cadastro e login (formato da resposta)", async () => {
  A = await makeUser("a");
  B = await makeUser("b");
});
if (!A || !B) {
  console.log("\nSem login não dá para continuar.");
  process.exit(1);
}
await check("cadastro repetido devolve 409", async () => {
  const r = await call("POST", "/auth/register", { json: { login: A.login, password: A.password } });
  ok(r.status === 409, `devolveu ${r.status}`);
});
await check("cadastro com login inválido devolve 422", async () => {
  const r = await call("POST", "/auth/register", { json: { login: "a b", password: "senha-de-teste-123" } });
  ok(r.status === 422, `devolveu ${r.status}`);
});
await check("senha errada devolve 401", async () => {
  const r = await call("POST", "/auth/login", { json: { login: A.login, password: "errada-errada" } });
  ok(r.status === 401, `devolveu ${r.status}`);
});
await check("rota protegida sem token devolve 401", async () => {
  const r = await call("GET", "/conversations");
  ok(r.status === 401, `devolveu ${r.status}`);
});
await check("token inválido devolve 401 (o front usa isto para a sessão expirada)", async () => {
  const r = await call("GET", "/conversations", { token: "token-invalido" });
  ok(r.status === 401, `devolveu ${r.status}`);
});

console.log("\nConversas");
await check("POST /conversations cria { id, title, archived }", async () => {
  const r = await call("POST", "/conversations", { token: A.token, json: { title: "Teste de contrato" } });
  ok(r.status === 200 || r.status === 201, `devolveu ${r.status}`);
  ok(Number.isInteger(r.data?.id), "sem `id` inteiro");
  ok(r.data?.title === "Teste de contrato", "`title` diferente do enviado");
  ok(r.data?.archived === false, "`archived` deveria ser false");
  conv = r.data;
});
await check("GET /conversations lista a conversa (e traz `archived`)", async () => {
  const r = await call("GET", "/conversations", { token: A.token });
  ok(r.status === 200 && Array.isArray(r.data), "não devolveu uma lista");
  const c = r.data.find((x) => x.id === conv.id);
  ok(c, "a conversa criada não apareceu");
  ok(typeof c.archived === "boolean", "item sem `archived` booleano");
});
await check("GET /conversations/{id}", async () => {
  const r = await call("GET", `/conversations/${conv.id}`, { token: A.token });
  ok(r.status === 200 && r.data?.id === conv.id, `devolveu ${r.status}`);
});
await check("conversa inexistente devolve 404", async () => {
  const r = await call("GET", "/conversations/999999999", { token: A.token });
  ok(r.status === 404, `devolveu ${r.status}`);
});

console.log("\nPerguntas");
await check("POST .../interactions com texto devolve { question, answer }", async () => {
  const r = await call("POST", `/conversations/${conv.id}/interactions`, {
    token: A.token,
    json: { content: "Como inserir em uma lista?" },
  });
  ok(r.status === 200 || r.status === 201, `devolveu ${r.status}`);
  ok(r.data?.question?.role === 0, "`question.role` deveria ser 0 (USER)");
  ok(r.data?.question?.content === "Como inserir em uma lista?", "`question.content` diferente do enviado");
  ok(r.data?.answer?.role === 1, "`answer.role` deveria ser 1 (MODEL)");
  ok(typeof r.data?.answer?.content === "string" && r.data.answer.content.length > 0, "resposta vazia");
});
await check("GET .../interactions devolve o histórico em ordem", async () => {
  const r = await call("GET", `/conversations/${conv.id}/interactions`, { token: A.token });
  ok(r.status === 200 && Array.isArray(r.data) && r.data.length >= 1, "histórico vazio ou não é lista");
  ok(r.data[0].question?.content === "Como inserir em uma lista?", "primeira pergunta não é a enviada primeiro");
});

console.log("\nImagens");
let imageId;
await check("POST multipart (content + image PNG) devolve question.image_id", async () => {
  const form = new FormData();
  form.set("content", "O que é isto?");
  form.set("image", new Blob([PNG], { type: "image/png" }), "imagem.png");
  const r = await call("POST", `/conversations/${conv.id}/interactions`, { token: A.token, form });
  ok(r.status === 200 || r.status === 201, `devolveu ${r.status}`);
  ok(typeof r.data?.question?.image_id === "string" && r.data.question.image_id, "sem `question.image_id`");
  ok(r.data?.answer?.content, "sem resposta");
  imageId = r.data.question.image_id;
});
await check("só imagem, sem texto, é aceito", async () => {
  const form = new FormData();
  form.set("content", "");
  form.set("image", new Blob([PNG], { type: "image/png" }), "imagem.png");
  const r = await call("POST", `/conversations/${conv.id}/interactions`, { token: A.token, form });
  ok(r.status === 200 || r.status === 201, `devolveu ${r.status}`);
});
await check("GET /images/{id} devolve os bytes, para o dono", async () => {
  const r = await call("GET", `/images/${imageId}`, { token: A.token });
  ok(r.status === 200, `devolveu ${r.status}`);
  ok(!r.res.headers.get("content-type")?.includes("json"), "o tipo deveria ser de imagem");
  const bytes = Buffer.from(await r.res.arrayBuffer());
  ok(bytes.equals(PNG), "os bytes devolvidos diferem dos enviados");
});
await check("o histórico traz image_id na pergunta com imagem", async () => {
  const r = await call("GET", `/conversations/${conv.id}/interactions`, { token: A.token });
  ok(r.data.some((i) => i.question?.image_id === imageId), "nenhuma pergunta com o image_id");
});
await check("SVG é recusado (4xx): o back valida o tipo pelos bytes", async () => {
  const form = new FormData();
  form.set("content", "x");
  form.set("image", new Blob([SVG], { type: "image/png" }), "imagem.png"); // mente no tipo
  const r = await call("POST", `/conversations/${conv.id}/interactions`, { token: A.token, form });
  ok(r.status >= 400 && r.status < 500, `devolveu ${r.status} (esperado 4xx)`);
});
await check("imagem acima de 900 KB é recusada (4xx)", async () => {
  const big = Buffer.concat([PNG, Buffer.alloc(1024 * 1024)]);
  const form = new FormData();
  form.set("content", "x");
  form.set("image", new Blob([big], { type: "image/png" }), "imagem.png");
  const r = await call("POST", `/conversations/${conv.id}/interactions`, { token: A.token, form });
  ok(r.status >= 400 && r.status < 500, `devolveu ${r.status} (esperado 4xx)`);
});

console.log("\nIsolamento entre usuários (outro usuário = 404 ou 403)");
await check("não vê a conversa de outra pessoa", async () => {
  const r = await call("GET", `/conversations/${conv.id}`, { token: B.token });
  ok(isNotFound(r.status), `devolveu ${r.status}`);
});
await check("não lista as conversas de outra pessoa", async () => {
  const r = await call("GET", "/conversations", { token: B.token });
  ok(!r.data.some((c) => c.id === conv.id), "a conversa de A apareceu na lista de B");
});
await check("não lê as mensagens de outra pessoa", async () => {
  const r = await call("GET", `/conversations/${conv.id}/interactions`, { token: B.token });
  ok(isNotFound(r.status), `devolveu ${r.status}`);
});
await check("não escreve na conversa de outra pessoa", async () => {
  const r = await call("POST", `/conversations/${conv.id}/interactions`, { token: B.token, json: { content: "oi" } });
  ok(isNotFound(r.status), `devolveu ${r.status}`);
});
await check("não renomeia nem exclui a conversa de outra pessoa", async () => {
  const p = await call("PATCH", `/conversations/${conv.id}`, { token: B.token, json: { title: "invadida" } });
  ok(isNotFound(p.status), `PATCH devolveu ${p.status}`);
  const d = await call("DELETE", `/conversations/${conv.id}`, { token: B.token });
  ok(isNotFound(d.status), `DELETE devolveu ${d.status}`);
});
await check("não baixa a imagem de outra pessoa", async () => {
  const r = await call("GET", `/images/${imageId}`, { token: B.token });
  ok(isNotFound(r.status), `devolveu ${r.status}`);
});

console.log("\nRenomear, arquivar e excluir");
await check("PATCH renomeia", async () => {
  const r = await call("PATCH", `/conversations/${conv.id}`, { token: A.token, json: { title: "Novo título" } });
  ok(r.status === 200 || r.status === 204, `devolveu ${r.status}`);
  const g = await call("GET", `/conversations/${conv.id}`, { token: A.token });
  ok(g.data?.title === "Novo título", "o título não mudou");
});
await check("PATCH arquiva e a conversa continua na lista com archived=true", async () => {
  const r = await call("PATCH", `/conversations/${conv.id}`, { token: A.token, json: { archived: true } });
  ok(r.status === 200 || r.status === 204, `devolveu ${r.status}`);
  const l = await call("GET", "/conversations", { token: A.token });
  const c = l.data.find((x) => x.id === conv.id);
  ok(c && c.archived === true, "a arquivada deve vir na lista, com archived=true");
});
await check("PATCH desarquiva", async () => {
  await call("PATCH", `/conversations/${conv.id}`, { token: A.token, json: { archived: false } });
  const g = await call("GET", `/conversations/${conv.id}`, { token: A.token });
  ok(g.data?.archived === false, "continua arquivada");
});
await check("DELETE devolve 204 e a conversa some", async () => {
  const d = await call("DELETE", `/conversations/${conv.id}`, { token: A.token });
  ok(d.status === 204 || d.status === 200, `devolveu ${d.status}`);
  const g = await call("GET", `/conversations/${conv.id}`, { token: A.token });
  ok(g.status === 404, `depois de excluir, GET devolveu ${g.status} (esperado 404)`);
});
await check("a imagem some junto com a conversa", async () => {
  const r = await call("GET", `/images/${imageId}`, { token: A.token });
  ok(isNotFound(r.status), `devolveu ${r.status}`);
});

console.log(`\n${passed} passaram, ${failures.length} falharam.`);
if (failures.length) {
  console.log("Falharam:\n - " + failures.join("\n - "));
  process.exit(1);
}
