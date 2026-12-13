import { BookOpenCheck, Camera, PenLine } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

// O que o LisBOT faz, no painel da esquerda (só em telas largas).
const FEATURES = [
  {
    icon: BookOpenCheck,
    title: "No padrão da disciplina",
    text: "Pseudocódigo com a notação e o método top-down das aulas.",
  },
  {
    icon: PenLine,
    title: "Corrige o que você escreveu",
    text: "Mande sua solução e veja o que ajustar, passo a passo.",
  },
  {
    icon: Camera,
    title: "Foto do caderno ou PDF",
    text: "Anexe o exercício ou o seu rascunho junto com a pergunta.",
  },
] as const;

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-dvh bg-bg pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
      {/* Painel da marca: só a partir de lg, para o celular ir direto ao formulário. */}
      <aside className="relative hidden w-[44%] max-w-xl flex-col justify-between overflow-hidden border-r border-border bg-surface p-10 lg:flex xl:p-14">
        {/* Brilho dourado atrás do grifo: só decoração. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-32 -top-32 size-[28rem] rounded-full bg-accent/25 blur-3xl"
        />
        <div className="relative flex items-center gap-3">
          <Logo size={40} />
          <span className="text-xl font-semibold">LisBOT</span>
        </div>

        <div className="relative">
          <p className="text-3xl font-semibold leading-tight 2xl:text-4xl">
            Seu monitor de algoritmos,
            <br />a qualquer hora.
          </p>
          <ul className="mt-10 flex flex-col gap-6">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-bg ring-1 ring-border">
                  <Icon size={20} aria-hidden="true" className="text-code-keyword" />
                </span>
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="mt-0.5 text-sm leading-6 text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-muted">
          Feito para os alunos de Ciência da Computação.
        </p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex justify-end p-3">
          <ThemeToggle />
        </div>
        <main
          id="conteudo"
          className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 pb-16"
        >
          {/* No celular a marca fica acima do formulário. */}
          <div className="mb-8 flex flex-col items-center gap-3 text-center lg:hidden">
            <Logo size={64} />
            <span className="text-2xl font-semibold">LisBOT</span>
            <p className="text-pretty text-sm text-muted">
              Seu monitor de algoritmos, a qualquer hora.
            </p>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
