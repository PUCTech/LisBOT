import { getSession } from "@/lib/auth/session";
import { API_TIMEOUT_MS, API_URL } from "./config";

/** Erro de comunicação com o back-end, com mensagem já em português. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Mensagem para o aluno a partir da resposta de erro do FastAPI
 * (`{"detail": "..."}`). O back-end atual devolve 503 quando o Gemini está
 * sobrecarregado (a mensagem dele já é amigável) e 502 em erro da chamada (o
 * texto traz detalhes internos do Gemini, então NÃO é mostrado ao aluno).
 */
async function errorMessage(res: Response): Promise<string> {
  if (res.status === 503) {
    const detail = await res.json().then((d) => d?.detail).catch(() => null);
    if (typeof detail === "string" && detail.length <= 200) return detail;
    return "O assistente está sobrecarregado agora. Tente de novo em alguns segundos.";
  }
  if (res.status === 502 || res.status === 504) {
    return "O assistente não conseguiu responder agora. Tente de novo em instantes.";
  }
  if (res.status >= 500) return "O servidor teve um problema ao responder. Tente de novo em instantes.";
  return `O servidor respondeu com erro (${res.status}).`;
}

/**
 * Único ponto que fala HTTP com o FastAPI. O cabeçalho de autenticação
 * (Authorization: Bearer <token>) é colocado aqui e em nenhum outro lugar.
 */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const session = await getSession();
  const auth: Record<string, string> = session?.token
    ? { Authorization: `Bearer ${session.token}` }
    : {};
  // Com FormData (envio de imagem) o fetch define o Content-Type sozinho,
  // com o "boundary" do multipart. Forçar JSON aqui quebraria o envio.
  const contentType: Record<string, string> =
    init?.body instanceof FormData ? {} : { "Content-Type": "application/json" };
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { ...contentType, ...auth, ...init?.headers },
      cache: "no-store",
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor (ou ela demorou demais).");
  }
  if (res.status === 401 && session) {
    // Token recusado pelo back (expirou ou foi revogado): a tela leva ao login.
    throw new ApiError("Sua sessão expirou. Entre novamente.", 401);
  }
  if (!res.ok) {
    throw new ApiError(await errorMessage(res), res.status);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Baixa um arquivo binário do back (ex.: imagem) com o token da sessão. */
export async function apiFetchBinary(
  path: string,
): Promise<{ bytes: ArrayBuffer; contentType: string } | null> {
  const session = await getSession();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {},
      cache: "no-store",
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor.");
  }
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new ApiError(`O servidor respondeu com erro (${res.status}).`, res.status);
  return {
    bytes: await res.arrayBuffer(),
    contentType: res.headers.get("content-type") ?? "",
  };
}
