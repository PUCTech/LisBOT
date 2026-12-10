"use client";

import { use, useEffect } from "react";
import { SESSION_EXPIRED_URL } from "@/lib/auth/constants";

/**
 * Se o back recusou o token ao carregar o histórico, leva ao login (a rota
 * /sessao-expirada limpa o cookie). Fica no AppShell, e não na lista, para
 * funcionar também com a barra lateral recolhida.
 */
export function ExpiryWatcher({ conversations }: { conversations: Promise<unknown> }) {
  const value = use(conversations);
  const expired = value === "expired";
  useEffect(() => {
    if (expired) window.location.assign(SESSION_EXPIRED_URL);
  }, [expired]);
  return null;
}
