// Conversa como o resto do app a enxerga (ver mappers.ts para o formato do back).
export type Conversation = {
  id: number;
  title: string;
  archived: boolean;
  /** O back só sabe arquivar: o menu esconde renomear, desarquivar e excluir. */
  archiveOnly?: true;
};
