"use client";

import { Suspense, use, useEffect, useState } from "react";
import { ArrowUpRight, Gauge, ListMinus, ListPlus, Repeat } from "lucide-react";
import { Logo } from "@/components/ui/Logo";

// Perguntas que o modo simulado sabe responder com pseudocódigo.
const SUGGESTIONS = [
  { question: "Como inserir um elemento na posição k de uma lista?", topic: "Listas", icon: ListPlus },
  { question: "Como remover o elemento da posição k de uma lista?", topic: "Listas", icon: ListMinus },
  { question: "O que é esforço computacional de um algoritmo?", topic: "Complexidade", icon: Gauge },
  { question: "Qual a diferença entre enquanto e repita?", topic: "Repetição", icon: Repeat },
] as const;

/** "Bom dia", "Boa tarde" ou "Boa noite" pelo relógio de quem está usando. */
function partOfDay(date: Date): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "Bom dia";
  if (hour >= 12 && hour < 18) return "Boa tarde";
  return "Boa noite";
}

/**
 * A saudação depende do relógio do aluno, e o servidor (Vercel) roda em UTC:
 * por isso ela só é montada no navegador, depois de carregar. O espaço fica
 * reservado (h-7) para a tela não pular quando ela aparece.
 */
function Greeting({ login }: { login: Promise<string | null> }) {
  const name = use(login);
  const [greeting, setGreeting] = useState<string | null>(null);
  useEffect(() => {
    // Só no navegador: o servidor não sabe a hora de quem está usando.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setGreeting(partOfDay(new Date()));
  }, []);
  if (!greeting) return null;
  return (
    <p className="animate-[fade-up_0.4s_ease-out] font-medium text-code-keyword [overflow-wrap:anywhere]">
      {name ? `${greeting}, ${name}!` : `${greeting}!`}
    </p>
  );
}

/** Tela inicial de uma conversa nova, ainda sem mensagens. */
export function Welcome({
  onPick,
  disabled,
  login,
}: {
  onPick: (question: string) => void;
  disabled: boolean;
  login: Promise<string | null>;
}) {
  // isolate: o brilho (-z-10) fica atrás do texto, mas dentro desta tela.
  return (
    <div className="isolate mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center px-4 py-6 text-center sm:py-8 md:px-6">
      <div className="relative">
        {/* Brilho dourado atrás do grifo: só decoração. Gradiente, e não blur:
            o filtro de desfoque deixa bordas quadradas no tema escuro. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -z-10 size-36 -translate-x-1/2 sm:size-56 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,var(--accent)_0%,transparent_65%)] opacity-35"
        />
        <span className="sm:hidden">
          <Logo size={56} />
        </span>
        <span className="hidden sm:block">
          <Logo size={72} />
        </span>
      </div>

      <div className="mt-4 h-7 sm:mt-6">
        <Suspense fallback={null}>
          <Greeting login={login} />
        </Suspense>
      </div>
      <h2 className="mt-1 text-balance text-xl font-semibold sm:text-3xl">
        Em que posso ajudar nos seus estudos?
      </h2>
      <p className="mt-2 max-w-md text-pretty text-sm text-muted sm:mt-3 sm:text-base">
        Pergunte sobre algoritmos e pseudocódigo da disciplina, ou peça para
        corrigir o que você escreveu.
      </p>

      <ul aria-label="Sugestões de perguntas" className="mt-6 grid w-full gap-2.5 sm:mt-10 sm:grid-cols-2 sm:gap-3">
        {SUGGESTIONS.map(({ question, topic, icon: Icon }, index) => (
          <li
            key={question}
            className="animate-[fade-up_0.4s_ease-out_both]"
            style={{ animationDelay: `${80 + index * 60}ms` }}
          >
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(question)}
              className="group flex h-full w-full items-center gap-3 rounded-2xl border border-border bg-surface p-3 text-left sm:items-start sm:p-4 transition hover:-translate-y-0.5 hover:border-accent hover:shadow-[0_8px_20px_-12px_rgb(0_0_0/0.25)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-bg ring-1 ring-border transition-colors group-hover:bg-accent group-hover:text-accent-contrast group-hover:ring-accent">
                <Icon size={18} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="hidden text-xs font-medium uppercase tracking-wide text-muted sm:block">
                  {topic}
                </span>
                <span className="block text-sm leading-6 sm:mt-0.5">{question}</span>
              </span>
              <ArrowUpRight
                size={18}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-muted opacity-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
              />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
