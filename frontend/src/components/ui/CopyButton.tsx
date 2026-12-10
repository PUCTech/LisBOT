"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { IconButton } from "./IconButton";

type Status = "idle" | "copied" | "failed";

export function CopyButton({
  text,
  label = "Copiar",
}: {
  text: string;
  label?: string;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Evita atualizar estado depois que o componente saiu da tela.
  useEffect(() => () => clearTimeout(timer.current), []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      // Acontece, por exemplo, em páginas http fora de localhost.
      setStatus("failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), 2000);
  }

  const message =
    status === "copied"
      ? "Copiado"
      : status === "failed"
        ? "Não foi possível copiar"
        : "";

  return (
    <>
      <IconButton size="sm" label={message || label} onClick={handleCopy}>
        {status === "copied" ? <Check size={16} /> : <Copy size={16} />}
      </IconButton>
      {/* Anuncia o resultado para leitores de tela. */}
      <span role="status" className="sr-only">
        {message}
      </span>
    </>
  );
}
