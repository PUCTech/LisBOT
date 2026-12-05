import type { Message } from "@/types/message";
import { getSession } from "@/lib/auth/session";
import { USE_MOCKS } from "./config";
import { ApiError, apiFetch } from "./http";
import { mapInteractions, type ApiInteraction } from "./mappers";
import { mockMessagesOf } from "./mock-db";

export async function listMessages(conversationId: number): Promise<Message[]> {
  if (USE_MOCKS) {
    const session = await getSession();
    if (!session) throw new ApiError("Sua sessão expirou. Entre novamente.", 401);
    return mockMessagesOf(session.userId, conversationId);
  }
  const data = await apiFetch<ApiInteraction[]>(
    `/conversations/${conversationId}/interactions`,
  );
  return mapInteractions(data);
}
