import type { Conversation } from "@/types/conversation";
import { getSession } from "@/lib/auth/session";
import { USE_MOCKS } from "./config";
import { ApiError, apiFetch } from "./http";
import { mapConversation, type ApiConversation } from "./mappers";
import {
  mockConversationOf,
  mockConversationsOf,
  mockDeleteConversation,
  mockUpdateConversation,
} from "./mock-db";

// Leitura de conversas, sempre do usuário logado. Cada função tem dois
// caminhos: simulado (padrão) e real (USE_MOCKS=false). No real, quem filtra
// por dono é o back-end, a partir do token enviado em http.ts.

async function mockUserId(): Promise<number> {
  const session = await getSession(); // ler o cookie também marca a página como dinâmica
  if (!session) throw new ApiError("Sua sessão expirou. Entre novamente.", 401);
  return session.userId;
}

/**
 * Todas as conversas do usuário, da mais recente para a mais antiga. As
 * arquivadas vêm junto (`archived: true`): a barra lateral as mostra à parte.
 */
export async function listConversations(): Promise<Conversation[]> {
  if (USE_MOCKS) return mockConversationsOf(await mockUserId());
  const data = await apiFetch<ApiConversation[]>("/conversations");
  return data.map(mapConversation);
}

/** `undefined` se não existe OU se pertence a outra pessoa (o mesmo 404 nos dois casos). */
export async function getConversation(id: number): Promise<Conversation | undefined> {
  if (USE_MOCKS) return mockConversationOf(await mockUserId(), id);
  try {
    return mapConversation(await apiFetch<ApiConversation>(`/conversations/${id}`));
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return undefined;
    throw e;
  }
}

const notFoundError = () => new ApiError("Conversa não encontrada.", 404);

/** Renomeia e/ou arquiva (PATCH). Conversa de outra pessoa = "não encontrada". */
export async function updateConversation(
  id: number,
  patch: { title?: string; archived?: boolean },
): Promise<void> {
  if (USE_MOCKS) {
    if (!mockUpdateConversation(await mockUserId(), id, patch)) throw notFoundError();
    return;
  }
  try {
    await apiFetch<unknown>(`/conversations/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 403)) throw notFoundError();
    throw e;
  }
}

/** Exclui a conversa e suas mensagens (DELETE). Não tem volta. */
export async function deleteConversation(id: number): Promise<void> {
  if (USE_MOCKS) {
    if (!mockDeleteConversation(await mockUserId(), id)) throw notFoundError();
    return;
  }
  try {
    await apiFetch<unknown>(`/conversations/${id}`, { method: "DELETE" });
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 403)) throw notFoundError();
    throw e;
  }
}
