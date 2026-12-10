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
        <span className="min-w-0 flex-1 truncate text-sm text-muted" title={current.login}>
          <span className="sr-only">Conectado como </span>
          {current.login}
        </span>
      )}
      <button type="submit" aria-label="Sair" title="Sair" className={iconButtonStyles("ghost")}>
        <LogOut size={20} />
      </button>
    </form>
  );
}
