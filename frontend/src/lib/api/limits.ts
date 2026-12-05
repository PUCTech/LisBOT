/** Tamanho máximo de uma mensagem (usado no campo e validado no servidor). */
export const MAX_MESSAGE_LENGTH = 4000;

/** Tamanho máximo do título de uma conversa. */
export const MAX_TITLE_LENGTH = 100;

/** Formatos de imagem aceitos (o Gemini lê os três). */
export const IMAGE_TYPES: readonly string[] = ["image/jpeg", "image/png", "image/webp"];

/**
 * Tamanho máximo da imagem enviada. Fica abaixo de 1 MB de propósito: é o
 * limite padrão do corpo de uma Server Action no Next.js. O navegador reduz a
 * foto antes de enviar (ver prepare-image.ts), então fotos do celular passam.
 */
export const MAX_IMAGE_BYTES = 900 * 1024;

/** Lado maior da imagem, em pixels, depois de reduzida no navegador. */
export const MAX_IMAGE_SIDE = 1600;
