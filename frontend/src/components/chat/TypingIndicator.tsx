import { Logo } from "@/components/ui/Logo";

/** Três pontos pulando ao lado do avatar. Decorativo: o aviso para leitores
    de tela fica numa região "status" no ChatView. */
export function TypingIndicator() {
  return (
    <div className="flex gap-4" aria-hidden="true">
      <div className="hidden shrink-0 sm:block">
        <Logo size={36} />
      </div>
      <div className="flex items-center gap-1.5 pt-1">
        {[0, 150, 300].map((delay) => (
          <span
            key={delay}
            style={{ animationDelay: `${delay}ms` }}
            className="size-2 rounded-full bg-muted motion-safe:animate-bounce"
          />
        ))}
      </div>
    </div>
  );
}
