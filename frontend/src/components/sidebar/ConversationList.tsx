"use client";

import { use, useState } from "react";
import { ChevronRight } from "lucide-react";
import { usePathname } from "next/navigation";
import type { Conversation } from "@/types/conversation";
import { ConversationItem } from "./ConversationItem";
import { useSidebar } from "./SidebarProvider";

/** Esqueleto mostrado enquanto o histórico carrega. */
export function ConversationListSkeleton() {
  return (
    <div aria-busy="true" className="mt-6">
      <p role="status" className="sr-only">
        Carregando histórico…
      </p>
      <div aria-hidden="true" className="space-y-2 px-3">
        {[70, 90, 60, 80].map((w) => (
          <div
            key={w}
            style={{ width: `${w}%` }}
            className="h-5 rounded-md bg-surface-strong motion-safe:animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}

/** O redirecionamento em si é do ExpiryWatcher (AppShell); aqui só o aviso. */
function SessionExpired() {
  return (
    <p role="status" className="mt-6 px-3 text-sm text-muted">
      Sua sessão expirou. Redirecionando para o login…
    </p>
  );
}

export function ConversationList({
  conversations: promise,
}: {
  conversations: Promise<Conversation[] | null | "expired">;
}) {
  const conversations = use(promise);
  const pathname = usePathname();
  const { closeMobile } = useSidebar();
  const [showArchived, setShowArchived] = useState(false);
  // Anúncio para leitor de tela depois de renomear, arquivar ou excluir.
  const [status, setStatus] = useState("");

  if (conversations === "expired") return <SessionExpired />;
  if (conversations === null) {
    return (
      <p role="alert" className="mt-6 px-3 text-sm text-danger">
        Não foi possível carregar o histórico.
      </p>
    );
  }

  const recent = conversations.filter((c) => !c.archived);
  const archived = conversations.filter((c) => c.archived);
  // Abrir uma conversa arquivada (pela URL) mantém a seção visível.
  const archivedOpen = showArchived || archived.some((c) => pathname === `/chat/${c.id}`);

  const renderItem = (c: Conversation) => (
    <ConversationItem
      key={c.id}
      conversation={c}
      active={pathname === `/chat/${c.id}`}
      onNavigate={() => closeMobile()}
      onNotify={setStatus}
    />
  );

  return (
    <nav aria-label="Histórico de conversas" className="mt-6 flex min-h-0 flex-1 flex-col">
      <p role="status" className="sr-only">
        {status}
      </p>

      <h2 className="px-3 pb-0 text-xs font-medium uppercase tracking-wide text-muted">
        Recentes
      </h2>

      {/* Esmaece as bordas da lista ao rolar; o py-2 deixa os itens em repouso fora do esmaecimento. */}
      <div className="min-h-0 flex-1 overflow-y-auto py-2 [mask-image:linear-gradient(to_bottom,transparent,black_8px,black_calc(100%-8px),transparent)]">
        {recent.length === 0 ? (
          <p className="px-3 text-sm text-muted">Nenhuma conversa ainda.</p>
        ) : (
          <ul className="space-y-1">{recent.map(renderItem)}</ul>
        )}

        {archived.length > 0 && (
          <div className="mt-4">
            <button
              type="button"
              aria-expanded={archivedOpen}
              aria-controls="conversas-arquivadas"
              onClick={() => setShowArchived(!archivedOpen)}
              className="flex min-h-11 w-full items-center gap-1 rounded-xl px-3 text-xs font-medium uppercase tracking-wide text-muted hover:bg-surface-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:min-h-8"
            >
              <ChevronRight
                size={14}
                aria-hidden="true"
                className={`transition-transform motion-reduce:transition-none ${archivedOpen ? "rotate-90" : ""}`}
              />
              Arquivadas ({archived.length})
            </button>
            {archivedOpen && (
              <ul id="conversas-arquivadas" className="mt-1 space-y-1">
                {archived.map(renderItem)}
              </ul>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
