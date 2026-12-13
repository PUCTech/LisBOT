"use client";

import { useState } from "react";
import type { Message } from "@/types/message";
import { BotMessage } from "./BotMessage";
import { UserMessage } from "./UserMessage";

// Mensagem nova sobe um pouco enquanto aparece. Some para quem pede menos movimento (globals.css).
const ENTER = "animate-[fade-up_0.3s_ease-out]";

/** Lista de mensagens. `children` (<li>) entram no fim: "digitando", erro. */
export function ChatMessages({
  messages,
  children,
}: {
  messages: Message[];
  children?: React.ReactNode;
}) {
  // As mensagens que já estavam na tela ao abrir a conversa não animam: só as novas.
  const [initialIds] = useState(() => new Set(messages.map((m) => m.id)));

  return (
    <ol
      aria-label="Mensagens da conversa"
      className="mx-auto w-full max-w-3xl space-y-8 px-4 py-6 md:px-6"
    >
      {messages.map((m) => (
        <li key={m.id} className={initialIds.has(m.id) ? undefined : ENTER}>
          {m.role === "user" ? (
            <UserMessage
              content={m.content}
              image={m.image}
              imageNotSaved={m.imageNotSaved}
              pdf={m.pdf}
              pdfNotSaved={m.pdfNotSaved}
            />
          ) : (
            <BotMessage content={m.content} />
          )}
        </li>
      ))}
      {children}
    </ol>
  );
}
