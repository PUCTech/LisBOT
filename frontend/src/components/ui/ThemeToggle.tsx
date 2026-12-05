"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { IconButton } from "./IconButton";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <IconButton
      label="Alternar tema claro/escuro"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      {/* Os dois ícones existem no HTML; o CSS (dark:) mostra o correto.
          Assim não há "piscada" nem erro de hidratação. */}
      <Moon size={20} className="dark:hidden" />
      <Sun size={20} className="hidden dark:block" />
    </IconButton>
  );
}
