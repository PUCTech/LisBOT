// Roda uma vez quando o servidor do Next.js inicia (local e na Vercel).
// Serve para falhar cedo, com uma mensagem clara, se faltar configuração de
// produção, em vez de o aluno descobrir pelo erro genérico de login.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  await import("@/lib/api/config"); // lança erro se USE_MOCKS=false sem API_URL
  const secret = process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === "production" && (!secret || secret.length < 16)) {
    throw new Error("Defina AUTH_SECRET (mínimo de 16 caracteres) nas variáveis de ambiente.");
  }
}
