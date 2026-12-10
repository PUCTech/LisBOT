import { getSession } from "@/lib/auth/session";
import { USE_MOCKS } from "./config";
import { mockImageOf } from "./mock-db";

/**
 * Busca uma imagem de conversa (servida por /imagens/{id}). `null` = não existe
 * ou é de outra pessoa. Com o back real é sempre `null`: ele não guarda imagens.
 */
export async function getImage(id: string): Promise<{ bytes: Uint8Array; mime: string } | null> {
  if (USE_MOCKS) {
    const session = await getSession();
    if (!session) return null;
    const img = mockImageOf(session.userId, id);
    return img ? { bytes: img.data, mime: img.mime } : null;
  }
  // O back não guarda imagens: elas só existem no modo simulado.
  return null;
}
