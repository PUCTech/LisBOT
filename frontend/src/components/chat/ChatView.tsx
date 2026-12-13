"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PageFrame } from "@/components/layout/PageFrame";
import { sendMessageAction } from "@/lib/api/actions";
import { SESSION_EXPIRED_URL } from "@/lib/auth/constants";
import { PDF_TYPE } from "@/lib/api/limits";
import { isRemembered, rememberAttachment, withSessionImages } from "@/lib/session-images";
import type { Message } from "@/types/message";
import { ChatMessages } from "./ChatMessages";
import { Composer, type Restore } from "./Composer";
import { TypingIndicator } from "./TypingIndicator";
import { Welcome } from "./Welcome";

/** Ordem da pergunta na conversa e o anexo (URL temporária da imagem ou nome do PDF), para lembrá-lo (session-images.ts). */
type Sent = { questionIndex: number; preview: string | null; pdf?: { name: string } };
type Failed = Sent & { id: number; text: string; image?: File; error: string };

const NO_LOGIN: Promise<string | null> = Promise.resolve(null);

/**
 * Tela de conversa: mensagens + campo de entrada.
 * `conversationId = null` é a tela de "Nova conversa": a conversa só passa a
 * existir quando a primeira pergunta é enviada.
 */
export function ChatView({
  title,
  conversationId,
  initialMessages,
  imagesEnabled = true,
  login = NO_LOGIN,
}: {
  title: string;
  conversationId: number | null;
  initialMessages: Message[];
  imagesEnabled?: boolean;
  /** Login de quem está usando, para a saudação da tela inicial. */
  login?: Promise<string | null>;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>(() =>
    withSessionImages(conversationId, initialMessages),
  );
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState<Failed | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [restore, setRestore] = useState<Restore | null>(null);

  // Id da conversa que está valendo (muda quando a primeira pergunta cria uma).
  const convId = useRef(conversationId);
  const nextId = useRef(Math.max(0, ...initialMessages.map((m) => m.id)) + 1);
  const endRef = useRef<HTMLDivElement>(null);
  // Endereços temporários das imagens enviadas; liberados ao sair da tela.
  const previews = useRef<string[]>([]);
  useEffect(() => {
    const list = previews.current;
    // As imagens lembradas para a sessão continuam valendo depois desta tela.
    return () => list.forEach((url) => !isRemembered(url) && URL.revokeObjectURL(url));
  }, []);
  const firstScroll = useRef(true);

  // O Next.js 16 mantém a tela anterior escondida na memória (Cache Components).
  // Sem isto, "Nova conversa" voltaria com as mensagens da conversa que acabou
  // de ser criada. Ao sair de cena, a tela "/" volta ao estado vazio.
  useEffect(() => {
    if (conversationId !== null) return;
    return () => {
      setMessages([]);
      setSending(false);
      setFailed(null);
      setAnnouncement("");
      setRestore(null);
      convId.current = null;
      nextId.current = 1;
      firstScroll.current = true;
    };
  }, [conversationId]);

  // Rolagem automática até o fim: sem animação na abertura e para quem pede
  // menos movimento; suave nas respostas novas.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    endRef.current?.scrollIntoView({
      block: "end",
      behavior: firstScroll.current || reduce ? "auto" : "smooth",
    });
    firstScroll.current = false;
  }, [messages.length, sending, failed]);

  async function deliver(messageId: number, text: string, sent: Sent, image?: File) {
    setSending(true);
    setFailed(null);
    setAnnouncement("");
    try {
      let form: FormData | null = null;
      if (image) {
        form = new FormData();
        form.set("image", image);
      }
      const res = await sendMessageAction(convId.current, text, form);
      convId.current = res.conversationId;
      if (res.ok) {
        if (sent.preview) {
          rememberAttachment(res.conversationId, sent.questionIndex, { image: { src: sent.preview } });
        } else if (sent.pdf) {
          rememberAttachment(res.conversationId, sent.questionIndex, { pdf: sent.pdf });
        }
        const id = nextId.current++;
        setMessages((m) => [...m, { id, role: "model", content: res.answer }]);
        setAnnouncement("O LisBOT respondeu.");
        // Primeira pergunta de uma "Nova conversa": vai para a URL da conversa.
        if (conversationId === null) router.replace(`/chat/${res.conversationId}`);
      } else if (res.expired) {
        // Token recusado pelo back: limpa o cookie e volta ao login.
        window.location.assign(SESSION_EXPIRED_URL);
      } else {
        // `sent` vem antes: no "Tentar novamente" ele é a falha anterior, e o
        // erro antigo dele não pode cobrir o erro desta tentativa.
        setFailed({ ...sent, id: messageId, text, image, error: res.error });
      }
    } catch {
      setFailed({ ...sent, id: messageId, text, image, error: "Sem conexão com o servidor. Tente de novo." });
    } finally {
      setSending(false);
    }
  }

  function handleSend(text: string, image?: File) {
    if (sending) return;
    const id = nextId.current++;
    // Mostra a imagem na hora (o back não a guarda). Do PDF, só o nome.
    const isPdf = image?.type === PDF_TYPE;
    const preview = image && !isPdf ? URL.createObjectURL(image) : null;
    const pdf = image && isPdf ? { name: image.name } : undefined;
    if (preview) previews.current.push(preview);
    const questionIndex = messages.filter((m) => m.role === "user" && m.id !== failed?.id).length;
    // Enviar algo novo descarta uma mensagem que tinha falhado.
    setMessages((m) => [
      ...m.filter((x) => x.id !== failed?.id),
      {
        id,
        role: "user",
        content: text,
        ...(preview ? { image: { src: preview } } : {}),
        ...(pdf ? { pdf } : {}),
      },
    ]);
    void deliver(id, text, { questionIndex, preview, pdf }, image);
  }

  function retry() {
    if (failed && !sending) void deliver(failed.id, failed.text, failed, failed.image);
  }

  function discard() {
    if (!failed) return;
    setMessages((m) => m.filter((x) => x.id !== failed.id));
    // Devolve o texto ao campo, para o aluno não precisar redigitar.
    setRestore({ nonce: Date.now(), text: failed.text, image: failed.image });
    setFailed(null);
  }

  return (
    <PageFrame
      title={title}
      composer={
        <Composer
          onSend={handleSend}
          sending={sending}
          restore={restore}
          autoFocus={conversationId === null}
          imagesEnabled={imagesEnabled}
        />
      }
    >
      {/* Região "viva": leitores de tela anunciam estas frases. */}
      <div role="status" aria-live="polite" className="sr-only">
        {sending ? "O LisBOT está digitando…" : announcement}
      </div>

      {messages.length === 0 && !sending ? (
        conversationId === null ? (
          <Welcome onPick={handleSend} disabled={sending} login={login} />
        ) : (
          <div className="flex h-full items-center justify-center px-8 text-center text-muted">
            Esta conversa ainda não tem mensagens.
          </div>
        )
      ) : (
        <ChatMessages messages={messages}>
          {sending && (
            <li>
              <TypingIndicator />
            </li>
          )}
          {failed && (
            <li role="alert" className="flex flex-wrap items-center justify-end gap-3 text-sm">
              <span className="text-danger">{failed.error}</span>
              <button
                type="button"
                onClick={retry}
                className="rounded-lg border border-border px-3 py-1.5 font-medium transition-colors hover:bg-surface-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                Tentar novamente
              </button>
              <button
                type="button"
                onClick={discard}
                className="rounded-lg px-3 py-1.5 text-muted transition-colors hover:bg-surface-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                Descartar
              </button>
            </li>
          )}
        </ChatMessages>
      )}
      <div ref={endRef} aria-hidden="true" />
    </PageFrame>
  );
}
