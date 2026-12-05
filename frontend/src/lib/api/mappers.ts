import type { Conversation } from "@/types/conversation";
import type { Message } from "@/types/message";

// Formatos do back-end (espelham os domains Pydantic). SE o FastAPI devolver
// algo diferente, o ajuste é só neste arquivo.
export type ApiMessage = { role: 0 | 1; content: string; image_id?: string | null }; // MessageRole: USER=0, MODEL=1
export type ApiInteraction = { question: ApiMessage; answer: ApiMessage | null };
export type ApiConversation = { id: number; title: string; archived: boolean };
// Resposta de POST /auth/login (PROPOSTA: o back ainda não tem login).
export type ApiLogin = { access_token: string; user_id: number; login: string };

const roleFromApi = (role: number): Message["role"] => (role === 0 ? "user" : "model");

export function mapConversation(c: ApiConversation): Conversation {
  return { id: c.id, title: c.title, archived: c.archived };
}

/** Cada interação (pergunta + resposta opcional) vira até duas mensagens. */
export function mapInteractions(list: ApiInteraction[]): Message[] {
  const out: Message[] = [];
  for (const i of list) {
    out.push({
      id: out.length + 1,
      role: roleFromApi(i.question.role),
      content: i.question.content,
      // A imagem é servida por /imagens/{id} (confere a sessão e anexa o token).
      ...(i.question.image_id ? { image: { src: `/imagens/${i.question.image_id}` } } : {}),
    });
    if (i.answer) {
      out.push({ id: out.length + 1, role: roleFromApi(i.answer.role), content: i.answer.content });
    }
  }
  return out;
}

export function mapLogin(l: ApiLogin): { userId: number; login: string; token: string } {
  return { userId: l.user_id, login: l.login, token: l.access_token };
}
