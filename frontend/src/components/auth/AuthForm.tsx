"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import type { AuthFormState } from "@/lib/auth/actions";

type Mode = "login" | "cadastro";

const COPY = {
  login: {
    title: "Entrar",
    submit: "Entrar",
    pending: "Entrando…",
    switchText: "Ainda não tem conta?",
    switchLink: "Criar conta",
    switchHref: "/cadastro",
  },
  cadastro: {
    title: "Criar conta",
    submit: "Criar conta",
    pending: "Criando conta…",
    switchText: "Já tem conta?",
    switchLink: "Entrar",
    switchHref: "/login",
  },
} as const;

// text-base (16px): abaixo disso o iOS dá zoom ao focar no campo.
const inputClass =
  "mt-1 h-11 w-full rounded-xl border border-border bg-surface px-3 text-base text-text placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-[invalid=true]:border-danger";

export function AuthForm({
  mode,
  action,
}: {
  mode: Mode;
  action: (prev: AuthFormState, formData: FormData) => Promise<AuthFormState>;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const copy = COPY[mode];
  const isRegister = mode === "cadastro";
  const errorId = useId();
  const hintId = useId();

  return (
    <div>
      <h1 className="text-center text-xl font-semibold">{copy.title}</h1>

      <form action={formAction} className="mt-6 flex flex-col gap-4" noValidate>
        <div>
          <label htmlFor="login" className="text-sm font-medium">
            Login
          </label>
          <input
            id="login"
            name="login"
            type="text"
            required
            maxLength={20}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            defaultValue={state?.login ?? ""}
            aria-invalid={state ? true : undefined}
            aria-describedby={[state ? errorId : null, isRegister ? hintId : null]
              .filter(Boolean)
              .join(" ") || undefined}
            className={inputClass}
          />
          {isRegister && (
            <p id={hintId} className="mt-1 text-xs text-muted">
              De 8 a 20 caracteres: letras minúsculas, números, _ . ou @.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="password" className="text-sm font-medium">
            Senha
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            maxLength={72}
            autoComplete={isRegister ? "new-password" : "current-password"}
            aria-invalid={state ? true : undefined}
            className={inputClass}
          />
          {isRegister && (
            <p className="mt-1 text-xs text-muted">Mínimo de 8 caracteres.</p>
          )}
        </div>

        {isRegister && (
          <div>
            <label htmlFor="confirm" className="text-sm font-medium">
              Confirmar senha
            </label>
            <input
              id="confirm"
              name="confirm"
              type="password"
              required
              maxLength={72}
              autoComplete="new-password"
              aria-invalid={state ? true : undefined}
              className={inputClass}
            />
          </div>
        )}

        {/* role="alert": o leitor de tela lê o erro assim que ele aparece. */}
        <div role="alert" id={errorId}>
          {state?.error && <p className="text-sm text-danger">{state.error}</p>}
        </div>

        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-xl bg-accent px-5 font-medium text-accent-contrast transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? copy.pending : copy.submit}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {copy.switchText}{" "}
        <Link
          href={copy.switchHref}
          className="font-medium text-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {copy.switchLink}
        </Link>
      </p>
    </div>
  );
}
