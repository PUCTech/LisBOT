// Configuração da camada de API. Roda só no servidor do Next.js, por isso as
// variáveis NÃO usam o prefixo NEXT_PUBLIC_ (a URL do back-end não vai para o
// navegador e não existe problema de CORS).
//
// Para conectar ao FastAPI: defina USE_MOCKS=false e API_URL (ver .env.example).

/** Dados simulados ligados por padrão. Só desliga com USE_MOCKS=false. */
export const USE_MOCKS = process.env.USE_MOCKS !== "false";

/**
 * MODO HÍBRIDO: o back-end atual (feat/gemini-rag) só tem POST /chat/perguntar.
 * Com USE_MOCKS=true e CHAT_FROM_BACKEND=true, contas e conversas continuam
 * simuladas (em memória), mas a RESPOSTA vem do back (Gemini + RAG).
 * Quando o back ganhar login e conversas, use USE_MOCKS=false.
 */
export const CHAT_FROM_BACKEND = USE_MOCKS && process.env.CHAT_FROM_BACKEND === "true";

/** O back-end atual ainda não aceita imagem: o botão some no modo híbrido. */
export const IMAGES_ENABLED = !CHAT_FROM_BACKEND;

/** Tempo máximo de espera pelo back-end (o Gemini pode demorar). */
export const API_TIMEOUT_MS = 60_000;

const IS_PRODUCTION = process.env.NODE_ENV === "production";

// Em produção (Vercel) a API real precisa de um endereço explícito: sem isto o
// padrão "localhost:8000" apontaria para a própria máquina da Vercel, e o erro
// só apareceria como "Não foi possível conectar ao servidor" para o aluno.
if (IS_PRODUCTION && (!USE_MOCKS || CHAT_FROM_BACKEND) && !process.env.API_URL) {
  throw new Error(
    "API_URL não está definida. Cadastre a variável API_URL (endereço https do FastAPI) nas Environment Variables da Vercel.",
  );
}

export const API_URL = (process.env.API_URL ?? "http://localhost:8000").replace(
  /\/$/,
  "",
);

if (IS_PRODUCTION && (!USE_MOCKS || CHAT_FROM_BACKEND) && !API_URL.startsWith("https://")) {
  // Só aviso: o token de login e as perguntas viajariam sem criptografia.
  console.warn("[LisBOT] API_URL não usa https. Em produção use https://.");
}
if (IS_PRODUCTION && USE_MOCKS) {
  // (no modo híbrido, só a resposta é real; contas e conversas continuam simuladas)
  // Na Vercel cada requisição pode cair em uma instância diferente: os dados
  // simulados (em memória) somem ou ficam inconsistentes. Serve só para demonstração.
  console.warn("[LisBOT] USE_MOCKS está ligado em produção: dados simulados não persistem na Vercel.");
}
