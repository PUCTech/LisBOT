// Configuração da camada de API. Roda só no servidor do Next.js, por isso as
// variáveis NÃO usam o prefixo NEXT_PUBLIC_ (a URL do back-end não vai para o
// navegador e não existe problema de CORS).
//
// Por padrão fala com o FastAPI de API_URL (localhost:8000 se não definida).

/**
 * Dados simulados (em memória, sem back-end): só com USE_MOCKS=true. Servem
 * para demonstrar a interface; por padrão o front usa o FastAPI de API_URL.
 */
export const USE_MOCKS = process.env.USE_MOCKS === "true";

/** O back aceita imagem na pergunta (PNG, JPEG ou WebP; não a guarda). */
export const IMAGES_ENABLED = true;

/**
 * Tempo máximo de espera pelo back-end (o Gemini pode levar mais de 1 min numa
 * solução completa). Fica acima do GEMINI_DEADLINE_MS do back (230 s), para o
 * erro do back chegar antes, e abaixo dos 300 s que a Vercel permite no plano grátis.
 */
export const API_TIMEOUT_MS = 240_000;

const IS_PRODUCTION = process.env.NODE_ENV === "production";
// Durante o `next build` a checagem abaixo não vale: o que importa é o servidor
// que vai rodar, e ele a repete ao iniciar (src/instrumentation.ts).
const IS_BUILD = process.env.NEXT_PHASE === "phase-production-build";

// Em produção (Vercel) a API real precisa de um endereço explícito: sem isto o
// padrão "localhost:8000" apontaria para a própria máquina da Vercel, e o erro
// só apareceria como "Não foi possível conectar ao servidor" para o aluno.
if (IS_PRODUCTION && !IS_BUILD && !USE_MOCKS && !process.env.API_URL) {
  throw new Error(
    "API_URL não está definida. Cadastre a variável API_URL (endereço https do FastAPI) nas Environment Variables da Vercel.",
  );
}

export const API_URL = (process.env.API_URL ?? "http://localhost:8000").replace(
  /\/$/,
  "",
);

if (IS_PRODUCTION && !USE_MOCKS && !API_URL.startsWith("https://")) {
  // Só aviso: o token de login e as perguntas viajariam sem criptografia.
  console.warn("[LisBOT] API_URL não usa https. Em produção use https://.");
}
if (IS_PRODUCTION && USE_MOCKS) {
  // Na Vercel cada requisição pode cair em uma instância diferente: os dados
  // simulados (em memória) somem ou ficam inconsistentes. Serve só para demonstração.
  console.warn("[LisBOT] USE_MOCKS está ligado em produção: dados simulados não persistem na Vercel.");
}
