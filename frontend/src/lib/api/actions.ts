"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth/session";
import { sendMessage, SendError, type ImageUpload } from "./chat";
import { detectImageType, isPdf } from "./image-check";
import { IMAGES_ENABLED } from "./config";
import { MAX_IMAGE_BYTES, MAX_MESSAGE_LENGTH, MAX_PDF_BYTES, PDF_TYPE } from "./limits";

export type SendActionResult =
  | { ok: true; conversationId: number; answer: string }
  | { ok: false; error: string; conversationId: number | null; expired?: true };

/**
 * Ação de servidor chamada pelo campo de entrada. Devolve o erro como dado
 * (em vez de lançar), porque em produção o Next.js esconde mensagens de
 * exceções lançadas por ações.
 */
export async function sendMessageAction(
  conversationId: number | null,
  content: string,
  /** FormData com o arquivo (imagem ou PDF) no campo "image" (opcional). */
  imageForm: FormData | null = null,
): Promise<SendActionResult> {
  // Defesa em profundidade: o proxy já barra quem não está logado, mas uma
  // Server Action é um endpoint público e confere a sessão por conta própria.
  const session = await getSession();
  if (!session) {
    return {
      ok: false,
      error: "Sua sessão expirou. Entre novamente.",
      conversationId,
      expired: true,
    };
  }

  // Anexo: o servidor confere tudo de novo (o navegador pode ser adulterado).
  let image: ImageUpload | undefined;
  const file = imageForm?.get("image");
  if (file instanceof File) {
    if (!IMAGES_ENABLED) {
      return { ok: false, error: "O envio de imagem ainda não está disponível.", conversationId };
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (isPdf(bytes)) {
      if (file.size > MAX_PDF_BYTES) {
        return { ok: false, error: "O PDF é grande demais (máximo de 3 MB).", conversationId };
      }
      image = { bytes, mime: PDF_TYPE };
    } else {
      if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
        return { ok: false, error: "A imagem é grande demais (máximo de 900 KB).", conversationId };
      }
      const mime = detectImageType(bytes);
      if (!mime) {
        return {
          ok: false,
          error: "Formato não suportado. Use uma imagem JPG, PNG ou WebP, ou um PDF.",
          conversationId,
        };
      }
      image = { bytes, mime };
    }
  }

  const text = content.trim();
  if (!text && !image) {
    return { ok: false, error: "Escreva uma mensagem ou anexe um arquivo.", conversationId };
  }
  if (text.length > MAX_MESSAGE_LENGTH) {
    return {
      ok: false,
      error: `A mensagem passa de ${MAX_MESSAGE_LENGTH} caracteres.`,
      conversationId,
    };
  }

  try {
    const result = await sendMessage(session.userId, conversationId, text, image);
    // Atualiza o histórico da barra lateral (nova conversa, ordem, título).
    revalidatePath("/", "layout");
    return { ok: true, ...result };
  } catch (e) {
    if (e instanceof SendError) {
      // Conversa criada, mas a pergunta falhou: ela já existe no histórico.
      if (conversationId === null && e.conversationId !== null) {
        revalidatePath("/", "layout");
      }
      return {
        ok: false,
        error: e.message,
        conversationId: e.conversationId,
        ...(e.status === 401 ? { expired: true as const } : {}),
      };
    }
    return { ok: false, error: "Erro inesperado ao enviar a mensagem.", conversationId };
  }
}
