import { getSession } from "@/lib/auth/session";
import { USE_MOCKS } from "./config";
import { ApiError, apiFetchBinary } from "./http";
import { detectImageType } from "./image-check";
import { mockImageOf } from "./mock-db";

/**
 * Busca uma imagem de conversa. `null` = não existe ou é de outra pessoa.
 * O tipo vem dos bytes (não do cabeçalho do back), e só PNG, JPEG e WebP passam.
 */
export async function getImage(id: string): Promise<{ bytes: Uint8Array; mime: string } | null> {
  if (USE_MOCKS) {
    const session = await getSession();
    if (!session) return null;
    const img = mockImageOf(session.userId, id);
    return img ? { bytes: img.data, mime: img.mime } : null;
  }
  const raw = await apiFetchBinary(`/images/${id}`);
  if (!raw) return null;
  const bytes = new Uint8Array(raw.bytes);
  const mime = detectImageType(bytes);
  if (!mime) throw new ApiError("O servidor devolveu um arquivo que não é uma imagem aceita.");
  return { bytes, mime };
}
