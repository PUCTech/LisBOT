"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type SidebarState = {
  /** Telas largas: barra expandida (288px) ou recolhida (só ícones). */
  expanded: boolean;
  setExpanded: (value: boolean) => void;
  /** Telas estreitas: a barra é uma gaveta que sobrepõe o conteúdo. */
  mobileOpen: boolean;
  openMobile: () => void;
  /** `restoreFocus`: devolve o foco ao botão do cabeçalho que abriu a gaveta. */
  closeMobile: (restoreFocus?: boolean) => void;
};

const SidebarContext = createContext<SidebarState | null>(null);

export const MENU_BUTTON_ID = "menu-button";

export function SidebarProvider({ children }: { children: ReactNode }) {
  // Começa recolhida, como no rascunho.
  const [expanded, setExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const openMobile = useCallback(() => setMobileOpen(true), []);
  const closeMobile = useCallback((restoreFocus = false) => {
    setMobileOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => document.getElementById(MENU_BUTTON_ID)?.focus());
    }
  }, []);

  const value = useMemo(
    () => ({ expanded, setExpanded, mobileOpen, openMobile, closeMobile }),
    [expanded, mobileOpen, openMobile, closeMobile],
  );

  return <SidebarContext value={value}>{children}</SidebarContext>;
}

export function useSidebar(): SidebarState {
  const context = useContext(SidebarContext);
  if (!context) throw new Error("useSidebar precisa estar dentro de <SidebarProvider>.");
  return context;
}
