import type { Conversation } from "@/types/conversation";
import type { Message } from "@/types/message";

// Formatos do back-end (espelham backend/src/api/schemas.py). SE o FastAPI
// devolver algo diferente, o ajuste é só neste arquivo.
export type ApiMessage = { role: 0 | 1; content: string }; // MessageRole: USER=0, MODEL=1
export type ApiInteraction = { question: ApiMessage; answer: ApiMessage | null };
export type ApiConversation = {
  conversation_id: number;
  title: string;
  archived: boolean;
  messages_count: number;
};
export type ApiConversationDetail = ApiConversation & { interactions: ApiInteraction[] };
export type ApiToken = { access_token: string; token_type: string };
export type ApiUser = { user_id: number; login: string };

/**
 * O back não guarda imagens: uma pergunta que era só uma imagem fica salva com
 * este texto (IMAGE_ONLY_QUESTION em backend/src/api/routes/messages.py).
 */
export const IMAGE_ONLY_QUESTION = "[imagem]";
/** O mesmo para uma pergunta que era só um PDF (PDF_ONLY_QUESTION no back). */
export const PDF_ONLY_QUESTION = "[pdf]";

const roleFromApi = (role: number): Message["role"] => (role === 0 ? "user" : "model");

export function mapConversation(c: ApiConversation): Conversation {
  // O back só sabe arquivar: renomear, excluir e desarquivar ficam fora do menu.
  return { id: c.conversation_id, title: c.title, archived: c.archived, archiveOnly: true };
}

/** Cada interação (pergunta + resposta opcional) vira até duas mensagens. */
export function mapInteractions(list: ApiInteraction[]): Message[] {
  const out: Message[] = [];
  for (const i of list) {
    const isUser = i.question.role === 0;
    const imageOnly = isUser && i.question.content === IMAGE_ONLY_QUESTION;
    const pdfOnly = isUser && i.question.content === PDF_ONLY_QUESTION;
    out.push({
      id: out.length + 1,
      role: roleFromApi(i.question.role),
      content: imageOnly || pdfOnly ? "" : i.question.content,
      ...(imageOnly ? { imageNotSaved: true as const } : {}),
      ...(pdfOnly ? { pdfNotSaved: true as const } : {}),
    });
    if (i.answer) {
      out.push({ id: out.length + 1, role: roleFromApi(i.answer.role), content: i.answer.content });
    }
  }
  return out;
}
