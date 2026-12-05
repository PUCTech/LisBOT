"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth/session";
import { deleteConversation, updateConversation } from "./conversations";
import { ApiError } from "./http";
import { MAX_TITLE_LENGTH } from "./limits";

export type ConversationActionResult = { ok: true } | { ok: false; error: string; expired?: true };

/**
 * Ações de servidor do menu de cada conversa. Como em actions.ts, o erro volta
 * como dado (em produção o Next.js esconde mensagens de exceções lançadas) e a
 * sessão é conferida aqui, porque uma Server Action é um endpoint público.
 */
async function run(id: number, task: () => Promise<void>): Promise<ConversationActionResult> {
  if (!Number.isInteger(id) || id < 1) return { ok: false, error: "Conversa não encontrada." };
  if (!(await getSession())) {
    return { ok: false, error: "Sua sessão expirou. Entre novamente.", expired: true };
  }
  try {
    await task();
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      return { ok: false, error: e.message, expired: true };
    }
    return { ok: false, error: e instanceof ApiError ? e.message : "Não foi possível concluir a ação." };
  }
  revalidatePath("/", "layout"); // atualiza a barra lateral e o título do cabeçalho
  return { ok: true };
}

export async function renameConversationAction(
  id: number,
  title: string,
): Promise<ConversationActionResult> {
  const clean = title.replace(/\s+/g, " ").trim();
  if (!clean) return { ok: false, error: "O título não pode ficar vazio." };
  if (clean.length > MAX_TITLE_LENGTH) {
    return { ok: false, error: `O título passa de ${MAX_TITLE_LENGTH} caracteres.` };
  }
  return run(id, () => updateConversation(id, { title: clean }));
}

export async function setArchivedAction(
  id: number,
  archived: boolean,
): Promise<ConversationActionResult> {
  return run(id, () => updateConversation(id, { archived }));
}

export async function deleteConversationAction(id: number): Promise<ConversationActionResult> {
  return run(id, () => deleteConversation(id));
}
