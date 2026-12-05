// No back-end, MessageRole é um IntEnum (USER = 0, MODEL = 1).
// Na API converteremos esse número para o texto abaixo.
export type MessageRole = "user" | "model";

export type Message = {
  id: number;
  role: MessageRole;
  content: string; // markdown
  /** Imagem anexada à pergunta do aluno (só mensagens de role "user"). */
  image?: { src: string };
};
