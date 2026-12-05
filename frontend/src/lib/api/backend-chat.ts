import { ApiError, apiFetch } from "./http";

// Contrato do back-end ATUAL (branch feat/gemini-rag):
//   POST /chat/perguntar   corpo { texto }   resposta { role: 1, content }
// O back responde a UMA pergunta por vez: não guarda histórico nem recebe
// as mensagens anteriores (ver docs/ALINHAMENTO-BACK.md).

type PerguntarOut = { role: number; content: string | null };

/** Envia a pergunta ao Gemini (com RAG) e devolve o texto da resposta. */
export async function askBackend(texto: string): Promise<string> {
  const out = await apiFetch<PerguntarOut>("/chat/perguntar", {
    method: "POST",
    body: JSON.stringify({ texto }),
  });
  const answer = typeof out?.content === "string" ? out.content.trim() : "";
  if (!answer) throw new ApiError("O assistente devolveu uma resposta vazia. Tente de novo.");
  return answer;
}
