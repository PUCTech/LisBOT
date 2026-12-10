export const SESSION_COOKIE = "lisbot_session";
/** Prazo máximo da sessão (7 dias). Com o back real, vale o prazo do token (ver session.ts). */
export const SESSION_MAX_AGE_S = 60 * 60 * 24 * 7;

/** Destino quando o back recusa o token: limpa o cookie e leva ao login. */
export const SESSION_EXPIRED_URL = "/sessao-expirada";
