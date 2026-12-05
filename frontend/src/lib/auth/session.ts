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

export async function createSession(user: { userId: number; login: string; token?: string }) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, signSession(user), {
    httpOnly: true, // o JavaScript do navegador não lê o cookie
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_S,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}
