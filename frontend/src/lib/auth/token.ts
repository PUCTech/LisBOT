import { createHmac, timingSafeEqual } from "node:crypto";
import { SESSION_MAX_AGE_S } from "./constants";

// Cookie de sessão ASSINADO (HMAC-SHA256), sem dependências. O conteúdo é
// legível, mas não pode ser alterado sem a chave: quem tentar trocar o userId
// invalida a assinatura. Não guarde segredos além do token do back (o cookie é
// httpOnly, então o JavaScript do navegador não o lê).

export type Session = {
  userId: number;
  login: string;
  /** Token devolvido pelo FastAPI (só com USE_MOCKS=false). */
  token?: string;
  /** Expiração, em segundos desde 1970. */
  exp: number;
};

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Defina AUTH_SECRET (mínimo de 16 caracteres) nas variáveis de ambiente.");
  }
  // Só para desenvolvimento local. Em produção a linha acima impede o uso.
  return "lisbot-chave-de-desenvolvimento-nao-usar-em-producao";
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function signSession(data: Omit<Session, "exp">, maxAgeS = SESSION_MAX_AGE_S): string {
  const session: Session = { ...data, exp: Math.floor(Date.now() / 1000) + maxAgeS };
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/** Devolve a sessão se a assinatura e a validade estiverem corretas; senão null. */
export function verifySessionValue(value: string | undefined): Session | null {
  if (!value) return null;
  const [payload, signature, extra] = value.split(".");
  if (!payload || !signature || extra !== undefined) return null;

  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  try {
    const s = JSON.parse(Buffer.from(payload, "base64url").toString()) as Session;
    const valid =
      Number.isInteger(s.userId) &&
      typeof s.login === "string" &&
      typeof s.exp === "number" &&
      s.exp > Date.now() / 1000;
    return valid ? s : null;
  } catch {
    return null;
  }
}
