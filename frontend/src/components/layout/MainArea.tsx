"use client";

import { useSidebar } from "@/components/sidebar/SidebarProvider";
import { useMediaQuery } from "@/hooks/useMediaQuery";

/** Área à direita da barra lateral. Fica inerte (sem foco nem cliques) enquanto
 *  a gaveta do celular está aberta, para o Tab não "escapar" para trás dela. */
export function MainArea({ children }: { children: React.ReactNode }) {
  const { mobileOpen } = useSidebar();
  const isDesktop = useMediaQuery("(min-width: 768px)", true);
  return (
    <div inert={!isDesktop && mobileOpen} className="flex min-w-0 flex-1 flex-col">
      {children}
    </div>
  );
}
