import { Logo } from "@/components/ui/Logo";

// Perguntas que o modo simulado sabe responder com pseudocódigo.
const SUGGESTIONS = [
  "Como inserir um elemento na posição k de uma lista?",
  "Como remover o elemento da posição k de uma lista?",
  "O que é esforço computacional de um algoritmo?",
  "Qual a diferença entre enquanto e repita?",
];

/** Tela inicial de uma conversa nova, ainda sem mensagens. */
export function Welcome({
  onPick,
  disabled,
}: {
  onPick: (question: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center px-4 py-8 text-center md:px-6">
      <Logo size={56} />
      <h2 className="mt-6 text-balance text-2xl font-semibold">
        Em que posso ajudar nos seus estudos?
      </h2>
      <p className="mt-2 max-w-md text-pretty text-muted">
        Pergunte sobre algoritmos e pseudocódigo da disciplina, ou peça para
        corrigir o que você escreveu.
      </p>

      <ul aria-label="Sugestões de perguntas" className="mt-8 grid w-full gap-3 sm:grid-cols-2">
        {SUGGESTIONS.map((question) => (
          <li key={question}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(question)}
              className="h-full min-h-14 w-full rounded-2xl border border-border bg-surface px-4 py-3 text-left text-sm leading-6 transition-colors hover:bg-surface-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50"
            >
              {question}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
