import { Logo } from "@/components/ui/Logo";
import { Markdown } from "./Markdown";

export function BotMessage({ content }: { content: string }) {
  return (
    // No celular o grifo some: a largura vai toda para a resposta (e o pseudocódigo).
    <div className="flex gap-4">
      <div className="hidden shrink-0 sm:block">
        <Logo size={36} />
      </div>
      {/* break-words: palavra ou link longo quebra em vez de vazar (sem encolher as colunas de tabelas). */}
      <div className="min-w-0 flex-1 break-words">
        <span className="sr-only">LisBOT:</span>
        <Markdown>{content}</Markdown>
      </div>
    </div>
  );
}
