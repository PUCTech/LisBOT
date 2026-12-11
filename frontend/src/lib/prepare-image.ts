import { IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_IMAGE_SIDE, MAX_PDF_BYTES, PDF_TYPE } from "@/lib/api/limits";

/** Erro com mensagem pronta para mostrar ao aluno. */
export class ImageError extends Error {}

/** O arquivo é um PDF? Alguns sistemas não informam o tipo: vale a extensão. */
export function looksLikePdf(file: File): boolean {
  return file.type === PDF_TYPE || (file.type === "" && /\.pdf$/i.test(file.name));
}

/**
 * Prepara o anexo antes de enviar: o PDF é conferido (começa com "%PDF-" e
 * cabe no limite) e vai como está; a imagem passa por prepareImage.
 */
export async function prepareAttachment(file: File): Promise<File> {
  if (!looksLikePdf(file)) return prepareImage(file);
  if (file.size === 0) throw new ImageError("Este PDF está vazio.");
  if (file.size > MAX_PDF_BYTES) {
    throw new ImageError("O PDF é grande demais (máximo de 3 MB). Mande só as páginas do exercício.");
  }
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  if (String.fromCharCode(...head) !== "%PDF-") {
    throw new ImageError("Este arquivo não é um PDF válido.");
  }
  return file.type === PDF_TYPE ? file : new File([file], file.name, { type: PDF_TYPE });
}

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/**
 * Prepara a imagem no navegador, antes de enviar:
 * - confere o formato (JPG, PNG ou WebP);
 * - se já é pequena, manda o arquivo original (um print de código em PNG
 *   continua nítido);
 * - senão, reduz para no máximo MAX_IMAGE_SIDE px e recomprime em JPEG até
 *   caber em MAX_IMAGE_BYTES. Fotos de celular (vários MB) passam a ter
 *   algumas centenas de KB. A rotação da foto (EXIF) é respeitada.
 */
export async function prepareImage(file: File): Promise<File> {
  if (!IMAGE_TYPES.includes(file.type)) {
    throw new ImageError("Formato não suportado. Use uma imagem JPG, PNG ou WebP, ou um PDF.");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new ImageError("Não foi possível abrir esta imagem. O arquivo pode estar corrompido.");
  }

  try {
    const fit = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
    if (fit === 1 && file.size <= MAX_IMAGE_BYTES) return file;

    let scale = fit;
    for (let attempt = 0; attempt < 6; attempt++) {
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new ImageError("Não foi possível preparar a imagem neste navegador.");
      // Fundo branco: JPEG não tem transparência (um PNG transparente ficaria preto).
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(bitmap, 0, 0, w, h);

      for (const quality of [0.85, 0.7, 0.55]) {
        const blob = await toBlob(canvas, quality);
        if (blob && blob.size <= MAX_IMAGE_BYTES) {
          return new File([blob], `imagem.${EXT["image/jpeg"]}`, { type: "image/jpeg" });
        }
      }
      scale *= 0.75; // ainda grande: reduz as dimensões e tenta de novo
    }
    throw new ImageError("A imagem é grande demais, mesmo depois de reduzida.");
  } finally {
    bitmap.close();
  }
}
