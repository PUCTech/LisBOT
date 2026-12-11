import type { Message } from "@/types/message";
import { BotMessage } from "./BotMessage";
import { UserMessage } from "./UserMessage";

/** Lista de mensagens. `children` (<li>) entram no fim: "digitando", erro. */
export function ChatMessages({
  messages,
  children,
}: {
  messages: Message[];
  children?: React.ReactNode;
}) {
  return (
    <ol
      aria-label="Mensagens da conversa"
      className="mx-auto w-full max-w-3xl space-y-8 px-4 py-6 md:px-6"
    >
      {messages.map((m) => (
        <li key={m.id}>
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
