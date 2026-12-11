// No back-end, MessageRole é um IntEnum (USER = 0, MODEL = 1).
// Na API converteremos esse número para o texto abaixo.
export type MessageRole = "user" | "model";

export type Message = {
  id: number;
  role: MessageRole;
  content: string; // markdown
  /** Imagem anexada à pergunta do aluno (só mensagens de role "user"). */
  image?: { src: string };
  /**
   * A pergunta era só uma imagem, e o back não guarda imagens: depois de
   * recarregar a página, sobra só este aviso no lugar dela.
   */
  imageNotSaved?: true;
  /** PDF anexado à pergunta: só o nome aparece na conversa. */
  pdf?: { name: string };
  /** A pergunta era só um PDF: depois de recarregar, sobra só este aviso. */
  pdfNotSaved?: true;
};
