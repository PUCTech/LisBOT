import { CHAT_FROM_BACKEND, USE_MOCKS } from "./config";
import { askBackend } from "./backend-chat";
import { ApiError, apiFetch } from "./http";
import { mapConversation, type ApiConversation, type ApiInteraction } from "./mappers";
import { EXTENSION } from "./image-check";
import { makeTitle, mockSend } from "./mock-db";

/** Imagem já validada (tipo e tamanho) pela ação de servidor. */
export type ImageUpload = { bytes: Uint8Array; mime: string };

export type SendResult = { conversationId: number; answer: string };

/**
 * Falha ao enviar. Guarda o id da conversa quando ela já tinha sido criada,
 * para a nova tentativa não criar uma conversa duplicada.
 */
export class SendError extends Error {
  constructor(
    message: string,
    readonly conversationId: number | null,
    readonly status?: number,
  ) {
    super(message);
    this.name = "SendError";
  }
}

/**
 * Envia a pergunta do aluno e devolve a resposta do LisBOT.
 * `conversationId = null` significa "nova conversa". `userId` é usado só no modo
 * simulado; no real, o back identifica a pessoa pelo token (http.ts).
 */
export async function sendMessage(
  userId: number,
  conversationId: number | null,
  content: string,
  image?: ImageUpload,
): Promise<SendResult> {
  let id = conversationId;
  try {
    if (USE_MOCKS) {
      // Modo híbrido: contas e conversas simuladas, resposta do back-end real.
      if (CHAT_FROM_BACKEND && image) {
        throw new ApiError("O back-end ainda não aceita imagens.");
      }
      return await mockSend(
        userId,
        id,
        content,
        image,
        CHAT_FROM_BACKEND ? () => askBackend(content) : undefined,
      );
    }

    // 1) Nova conversa: cria antes, com o começo da pergunta como título.
    if (id === null) {
      const created = await apiFetch<ApiConversation>("/conversations", {
        method: "POST",
        body: JSON.stringify({ title: makeTitle(content || "Imagem") }),
      });
      id = mapConversation(created).id;
    }
    // 2) Envia a pergunta; o back responde com a interação (pergunta + resposta).
    // Com imagem, o corpo é multipart (campos "content" e "image").
    let body: BodyInit;
    if (image) {
      const form = new FormData();
      form.set("content", content);
      form.set(
        "image",
        new Blob([new Uint8Array(image.bytes)], { type: image.mime }),
        `imagem.${EXTENSION[image.mime] ?? "bin"}`,
      );
      body = form;
    } else {
      body = JSON.stringify({ content });
    }
    const interaction = await apiFetch<ApiInteraction>(`/conversations/${id}/interactions`, {
      method: "POST",
      body,
    });
    if (!interaction.answer) {
      throw new ApiError("O servidor não devolveu uma resposta.");
    }
    return { conversationId: id, answer: interaction.answer.content };
  } catch (e) {
    const message = e instanceof ApiError ? e.message : "Erro inesperado ao enviar a mensagem.";
    throw new SendError(message, id, e instanceof ApiError ? e.status : undefined);
  }
}
