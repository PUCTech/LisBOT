import { cookies } from "next/headers";
import { connection } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE_S } from "./constants";
import { signSession, verifySessionValue, type Session } from "./token";

/** Sessão do usuário que fez a requisição, ou null se não estiver logado. */
export async function getSession(): Promise<Session | null> {
  // Conferir a validade usa a hora atual (Date.now). Com Cache Components o
  // Next.js recusa isso durante a pré-renderização; connection() adia o
  // restante para o momento da requisição, quando a hora já pode ser lida.
  await connection();
  const jar = await cookies();
  return verifySessionValue(jar.get(SESSION_COOKIE)?.value);
}

/**
 * Quanto a sessão pode durar: até o token do back vencer (o `exp` do JWT, em
 * geral 60 minutos), para o aluno não ficar "logado" com um token já recusado.
 * Sem token (modo simulado), SESSION_MAX_AGE_S.
 */
function lifetimeS(token?: string): number {
  if (!token) return SESSION_MAX_AGE_S;
  try {
    const { exp } = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    if (typeof exp === "number") {
      return Math.max(0, Math.min(SESSION_MAX_AGE_S, Math.floor(exp - Date.now() / 1000)));
    }
  } catch {
    // Token em outro formato: fica o prazo padrão, e um 401 do back leva ao login.
  }
  return SESSION_MAX_AGE_S;
}

export async function createSession(user: { userId: number; login: string; token?: string }) {
  const jar = await cookies();
  const maxAge = lifetimeS(user.token);
  jar.set(SESSION_COOKIE, signSession(user, maxAge), {
    httpOnly: true, // o JavaScript do navegador não lê o cookie
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}
