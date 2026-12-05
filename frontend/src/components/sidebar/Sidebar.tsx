"use client";

import Link from "next/link";
import { Suspense, useEffect } from "react";
import { Clock, PanelLeft, PanelLeftClose, Plus, X } from "lucide-react";
import { IconButton, iconButtonStyles } from "@/components/ui/IconButton";
import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { Conversation } from "@/types/conversation";
import type { SessionUser } from "@/types/user";
import { AccountMenu } from "./AccountMenu";
import { ConversationList, ConversationListSkeleton } from "./ConversationList";
import { useSidebar } from "./SidebarProvider";

const CLOSE_BUTTON_ID = "sidebar-close";

export function Sidebar({
  conversations,
  user,
}: {
  conversations: Promise<Conversation[] | null | "expired">;
  user: Promise<SessionUser | null>;
}) {
  const { expanded, setExpanded, mobileOpen, closeMobile } = useSidebar();
  // md (768px) é o ponto de virada: abaixo dele a barra é uma gaveta.
  const isDesktop = useMediaQuery("(min-width: 768px)", true);
  const showFull = !isDesktop || expanded;
  const drawerOpen = !isDesktop && mobileOpen;

  // Gaveta aberta: o foco vai para dentro dela e Esc fecha.
  useEffect(() => {
    if (!drawerOpen) return;
    document.getElementById(CLOSE_BUTTON_ID)?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") closeMobile(true);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, closeMobile]);

  const toggleLabel = expanded ? "Recolher barra lateral" : "Expandir barra lateral";
  const toggleButton = (
    <IconButton
      label={toggleLabel}
      aria-expanded={expanded}
      aria-controls="sidebar"
      onClick={() => setExpanded(!expanded)}
    >
      {expanded ? <PanelLeftClose size={20} /> : <PanelLeft size={20} />}
    </IconButton>
  );

  return (
    <>
      {drawerOpen && (
        <div
          aria-hidden="true"
          onClick={() => closeMobile(true)}
          className="fixed inset-0 z-30 bg-black/50"
        />
      )}

      <aside
        id="sidebar"
        aria-label="Barra lateral"
        // Gaveta fechada no celular: fora da tela e fora da ordem do Tab.
        inert={!isDesktop && !mobileOpen}
        className={[
          "flex flex-col overflow-hidden border-r border-border bg-surface py-4",
          // Celular: gaveta por cima do conteúdo, deslizando da esquerda.
          "fixed inset-y-0 left-0 z-40 w-72 max-w-[85vw] px-3 shadow-xl transition-transform duration-200",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          // Tela larga: coluna que empurra o conteúdo (como na Etapa 2).
          "md:static md:z-auto md:max-w-none md:shrink-0 md:translate-x-0 md:shadow-none md:transition-[width]",
          expanded ? "md:w-72 md:px-3" : "md:w-17 md:items-center md:px-0",
        ].join(" ")}
      >
        {showFull ? (
          <>
            <div className="flex items-center gap-3">
              <Logo />
              <span className="flex-1 text-lg font-semibold">LisBOT</span>
              {isDesktop ? (
                toggleButton
              ) : (
                <IconButton
                  id={CLOSE_BUTTON_ID}
                  label="Fechar menu"
                  onClick={() => closeMobile(true)}
                >
                  <X size={20} />
                </IconButton>
              )}
            </div>

            <Link
              id="nova-conversa-link"
              href="/"
              onClick={() => closeMobile()}
              className="mt-6 flex h-11 items-center gap-2 rounded-xl border border-border bg-bg px-3 text-sm font-medium transition-colors hover:bg-surface-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:h-10"
            >
              <Plus size={20} />
              Nova conversa
            </Link>

            <Suspense fallback={<ConversationListSkeleton />}>
              <ConversationList conversations={conversations} />
            </Suspense>
          </>
        ) : (
          <>
            <Logo />
            <nav aria-label="Navegação principal" className="mt-4 flex flex-col gap-3">
              {toggleButton}
              <Link
                href="/"
                aria-label="Nova conversa"
                title="Nova conversa"
                className={iconButtonStyles("outlined")}
              >
                <Plus size={20} />
              </Link>
              <IconButton
                label="Histórico de conversas"
                aria-expanded={false}
                aria-controls="sidebar"
                onClick={() => setExpanded(true)}
              >
                <Clock size={20} />
              </IconButton>
            </nav>
          </>
        )}

        <div className="mt-auto flex flex-col gap-2 pt-4">
          <Suspense fallback={null}>
            <AccountMenu user={user} compact={!showFull} />
          </Suspense>
          <ThemeToggle />
        </div>
      </aside>
    </>
  );
}
