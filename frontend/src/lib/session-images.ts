// O back não guarda as imagens das perguntas (só o Gemini as vê). Para o aluno
// não perder de vista a imagem que acabou de enviar, o navegador a guarda aqui
// enquanto a aba estiver aberta: inclusive quando a primeira pergunta cria a
// conversa e a tela muda para /chat/{id}. Ao recarregar a página, some.
import type { Message } from "@/types/message";

/** Chave: `${conversa}:${ordem da pergunta do aluno}`. Valor: URL temporária (blob:). */
const images = new Map<string, string>();

const key = (conversationId: number, questionIndex: number) => `${conversationId}:${questionIndex}`;

export function rememberImage(conversationId: number, questionIndex: number, src: string) {
  images.set(key(conversationId, questionIndex), src);
}

export function isRemembered(src: string): boolean {
  for (const value of images.values()) if (value === src) return true;
  return false;
}

/** Devolve as imagens guardadas às perguntas do aluno que as tinham. */
export function withSessionImages(conversationId: number | null, messages: Message[]): Message[] {
  if (conversationId === null || images.size === 0) return messages;
  let questionIndex = 0;
  return messages.map((m) => {
    if (m.role !== "user") return m;
    const src = images.get(key(conversationId, questionIndex++));
    if (!src || m.image) return m;
    return { ...m, image: { src }, imageNotSaved: undefined };
  });
}
