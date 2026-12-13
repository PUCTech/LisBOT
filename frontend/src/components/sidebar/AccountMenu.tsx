"use client";

import { use } from "react";
import { LogOut } from "lucide-react";
import { iconButtonStyles } from "@/components/ui/IconButton";
import { logoutAction } from "@/lib/auth/actions";
import type { SessionUser } from "@/types/user";

/** Quem está logado e o botão de sair. `compact` = barra recolhida (só o ícone). */
export function AccountMenu({
  user,
  compact,
}: {
  user: Promise<SessionUser | null>;
  compact: boolean;
}) {
  const current = use(user);
  if (!current) return null;

  return (
    <form action={logoutAction} className={compact ? "" : "flex items-center gap-2"}>
      {!compact && (
        <>
          {/* Inicial do login num círculo, como um avatar. */}
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent/25 text-sm font-semibold uppercase text-code-keyword ring-1 ring-accent/40"
          >
            {current.login.charAt(0)}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-medium" title={current.login}>
            <span className="sr-only">Conectado como </span>
            {current.login}
          </span>
        </>
      )}
      <button type="submit" aria-label="Sair" title="Sair" className={iconButtonStyles("ghost")}>
        <LogOut size={20} />
      </button>
    </form>
  );
}
