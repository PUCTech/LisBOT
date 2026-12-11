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

/** PDF também pode ser anexado (lista de exercícios, enunciado, material). */
export const PDF_TYPE = "application/pdf";

/**
 * Tamanho máximo do PDF. Um PDF não pode ser reduzido no navegador como uma
 * foto, então o limite é maior que o da imagem, mas cabe no corpo da Server
 * Action (next.config.ts, 4 MB) e no limite de 4,5 MB por requisição da Vercel.
 */
export const MAX_PDF_BYTES = 3 * 1024 * 1024;

/** O que o seletor de arquivo oferece. */
export const ATTACH_ACCEPT = [...IMAGE_TYPES, PDF_TYPE, ".pdf"].join(",");
