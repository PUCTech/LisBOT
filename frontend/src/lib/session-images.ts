// O back não guarda os anexos das perguntas (só o Gemini os vê). Para o aluno
// não perder de vista o que acabou de enviar, o navegador guarda aqui a imagem
// (ou o nome do PDF) enquanto a aba estiver aberta: inclusive quando a
// primeira pergunta cria a conversa e a tela muda para /chat/{id}. Ao
// recarregar a página, some.
import type { Message } from "@/types/message";

export type SessionAttachment = { image: { src: string } } | { pdf: { name: string } };

/** Chave: `${conversa}:${ordem da pergunta do aluno}`. */
const saved = new Map<string, SessionAttachment>();

const key = (conversationId: number, questionIndex: number) => `${conversationId}:${questionIndex}`;

export function rememberAttachment(
  conversationId: number,
  questionIndex: number,
  attachment: SessionAttachment,
) {
  saved.set(key(conversationId, questionIndex), attachment);
}

/** A URL temporária (blob:) ainda é usada por um anexo guardado? */
export function isRemembered(src: string): boolean {
  for (const value of saved.values()) if ("image" in value && value.image.src === src) return true;
  return false;
}

/** Devolve os anexos guardados às perguntas do aluno que os tinham. */
export function withSessionImages(conversationId: number | null, messages: Message[]): Message[] {
  if (conversationId === null || saved.size === 0) return messages;
  let questionIndex = 0;
  return messages.map((m) => {
    if (m.role !== "user") return m;
    const attachment = saved.get(key(conversationId, questionIndex++));
    if (!attachment) return m;
    if ("image" in attachment) {
      return m.image ? m : { ...m, image: attachment.image, imageNotSaved: undefined };
    }
    return m.pdf ? m : { ...m, pdf: attachment.pdf, pdfNotSaved: undefined };
  });
}
