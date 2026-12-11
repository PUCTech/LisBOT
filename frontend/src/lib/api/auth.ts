import { USE_MOCKS } from "./config";
import { ApiError, apiFetch } from "./http";
import type { ApiToken, ApiUser } from "./mappers";
import { mockLogin, mockRegister } from "./mock-db";

/** Falha de login/cadastro com mensagem já em português, segura para mostrar ao usuário. */
export class AuthFailure extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthFailure";
  }
}

export type AuthUser = { userId: number; login: string; token?: string };

/** Cria a conta. Não inicia sessão (quem chama faz o login em seguida). */
export async function registerUser(login: string, password: string): Promise<void> {
  try {
    if (USE_MOCKS) return mockRegister(login, password);
    await apiFetch<unknown>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ login, password }),
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) throw new AuthFailure("Este login já está em uso.");
    if (e instanceof ApiError && e.status === 422) throw new AuthFailure("Login ou senha em formato inválido.");
    throw new AuthFailure(e instanceof ApiError ? e.message : "Não foi possível criar a conta.");
  }
}

/** Confere login e senha. A mensagem de erro é a mesma para login inexistente e senha errada. */
export async function loginUser(login: string, password: string): Promise<AuthUser> {
  try {
    if (USE_MOCKS) {
      const user = await mockLogin(login, password);
      if (!user) throw new AuthFailure("Login ou senha incorretos.");
      return user;
    }
    const { access_token: token } = await apiFetch<ApiToken>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ login, password }),
    });
    // O token não traz o id nem o login: quem é a pessoa vem de /auth/me.
    const me = await apiFetch<ApiUser>("/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    return { userId: me.user_id, login: me.login, token };
  } catch (e) {
    if (e instanceof AuthFailure) throw e;
    if (e instanceof ApiError && (e.status === 400 || e.status === 401 || e.status === 404)) {
      throw new AuthFailure("Login ou senha incorretos.");
    }
    // O back bloqueia o login por alguns minutos depois de várias senhas erradas.
    if (e instanceof ApiError && e.status === 429) throw new AuthFailure(e.message);
    throw new AuthFailure(e instanceof ApiError ? e.message : "Não foi possível entrar.");
  }
}
