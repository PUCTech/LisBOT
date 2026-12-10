"use client";

import { Menu } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
import { MENU_BUTTON_ID, useSidebar } from "./SidebarProvider";

/** Botão do cabeçalho que abre a gaveta. Só aparece em telas estreitas. */
export function MobileMenuButton() {
  const { mobileOpen, openMobile } = useSidebar();
  return (
    <IconButton
      id={MENU_BUTTON_ID}
      label="Abrir menu"
      aria-expanded={mobileOpen}
      aria-controls="sidebar"
      onClick={openMobile}
      className="md:hidden"
    >
      <Menu size={22} />
    </IconButton>
  );
}
