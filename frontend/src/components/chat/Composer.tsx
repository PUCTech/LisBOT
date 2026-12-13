"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, FileText, Paperclip, X } from "lucide-react";
import { ATTACH_ACCEPT, MAX_MESSAGE_LENGTH, PDF_TYPE } from "@/lib/api/limits";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { ImageError, looksLikePdf, prepareAttachment } from "@/lib/prepare-image";

const MAX_HEIGHT = 200; // px: depois disso o campo passa a rolar
/** Ajusta a altura do campo ao conteúdo, até MAX_HEIGHT (depois ele rola). */
function fitHeight(el: HTMLTextAreaElement) {
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
}

/** "850 KB" ou "2,4 MB". */
function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** Campo de entrada: Enter envia, Shift+Enter quebra a linha. */
export type Restore = { nonce: number; text: string; image?: File };

export function Composer({
  onSend,
  sending,
  restore = null,
  autoFocus = false,
  imagesEnabled = true,
}: {
  onSend: (text: string, image?: File) => void;
  sending: boolean;
  /** Devolve texto e imagem ao campo (ex.: mensagem descartada). Mude o `nonce` a cada vez. */
  restore?: Restore | null;
  autoFocus?: boolean;
  /** false quando o back-end ainda não aceita anexos: somem o botão, o colar e o arrastar. */
  imagesEnabled?: boolean;
}) {
  const [text, setText] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  // Um arquivo está sendo arrastado sobre a página: mostra o aviso de soltar.
  const [dragging, setDragging] = useState(false);
  const [seenNonce, setSeenNonce] = useState(restore?.nonce);
  if (restore && restore.nonce !== seenNonce) {
    setSeenNonce(restore.nonce);
    setText((current) => current || restore.text);
    setImage((current) => current ?? restore.image ?? null);
  }
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const canSend = (text.trim().length > 0 || image !== null) && !sending && !preparing;
  // No celular a frase longa ocupava 3 linhas. No servidor vale a longa (`true`);
  // o celular troca para a curta logo depois de carregar.
  const wide = useMediaQuery("(min-width: 640px)", true);
  const placeholder = wide
    ? "Pergunte sobre o pseudocódigo ou um algoritmo da aula…"
    : "Pergunte sobre algoritmos…";

  const isPdf = image?.type === PDF_TYPE;
  // Miniatura da imagem anexada; o endereço temporário é liberado ao trocar/sair.
  const preview = useMemo(
    () => (image && image.type !== PDF_TYPE ? URL.createObjectURL(image) : null),
    [image],
  );
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  // Cresce com o texto (ou com a frase de exemplo), até MAX_HEIGHT.
  useEffect(() => {
    if (ref.current) fitHeight(ref.current);
  }, [text, placeholder]);

  // A fonte (Inter) chega depois da primeira medida: com a fonte provisória a
  // frase quebra em menos linhas, e o campo ficava cortado, com barra de
  // rolagem, sem a largura mudar. Mede de novo quando as fontes terminam.
  useEffect(() => {
    let active = true;
    document.fonts?.ready.then(() => {
      if (active && ref.current) fitHeight(ref.current);
    });
    return () => {
      active = false;
    };
  }, []);

  // A altura também depende da largura: girar o celular, redimensionar a janela
  // ou abrir/fechar a barra lateral muda quantas linhas o texto (ou o
  // placeholder) ocupa. Só a largura importa: reagir à altura, que o próprio
  // fitHeight muda, entraria em loop.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fitHeight(el);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Foco automático só com mouse/teclado: no celular abriria o teclado à toa.
  useEffect(() => {
    if (autoFocus && window.matchMedia("(pointer: fine)").matches) {
      ref.current?.focus();
    }
  }, [autoFocus]);

  async function attach(file: File, note: string | null = null) {
    setImageError(null);
    setPreparing(true);
    try {
      setImage(await prepareAttachment(file));
      setImageError(note);
    } catch (e) {
      setImageError(e instanceof ImageError ? e.message : "Não foi possível anexar o arquivo.");
    } finally {
      setPreparing(false);
    }
  }

  // Arrastar e soltar: vale a tela toda, não só o campo. A versão mais nova de
  // attach/busy fica num ref, para os ouvintes não precisarem ser recriados.
  const latest = useRef({ attach, busy: sending || preparing });
  useEffect(() => {
    latest.current = { attach, busy: sending || preparing };
  });
  useEffect(() => {
    if (!imagesEnabled) return;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    let depth = 0; // dragenter/dragleave disparam em cada elemento filho
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const onOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault(); // sem isto o navegador abriria o arquivo na aba
      if (e.dataTransfer) e.dataTransfer.dropEffect = latest.current.busy ? "none" : "copy";
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const files = Array.from(e.dataTransfer?.files ?? []);
      if (files.length === 0 || latest.current.busy) return;
      const note = files.length > 1 ? "Só dá para anexar um arquivo por mensagem: anexei o primeiro." : null;
      void latest.current.attach(files[0], note);
    };
    window.addEventListener("dragenter", onEnter);
    window.addEventListener("dragover", onOver);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onEnter);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("drop", onDrop);
      setDragging(false);
    };
  }, [imagesEnabled]);

  function submit() {
    if (!canSend) return;
    onSend(text.trim(), image ?? undefined);
    setText("");
    setImage(null);
    setImageError(null);
    ref.current?.focus();
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 md:px-6">
      {/* Sombra leve: o campo "flutua" sobre a conversa. No foco, anel dourado suave (como no login). */}
      <div className="rounded-3xl border border-border bg-surface p-2 shadow-[0_6px_20px_-12px_rgb(0_0_0/0.25)] transition-[border-color,box-shadow] focus-within:border-focus focus-within:ring-4 focus-within:ring-accent/30">
        {image && (
          <div className="flex items-center gap-3 px-2 pb-2 pt-1">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview}
                alt="Pré-visualização da imagem anexada"
                className="size-16 rounded-xl border border-border object-cover"
              />
            ) : (
              <div className="flex size-16 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-strong text-muted">
                <FileText size={26} aria-hidden="true" />
              </div>
            )}
            <span className="min-w-0 flex-1 truncate text-sm text-muted">
              {isPdf ? image.name : "Imagem anexada"} · {formatSize(image.size)}
            </span>
            <button
              type="button"
              onClick={() => {
                setImage(null);
                setImageError(null);
              }}
              aria-label={isPdf ? "Remover PDF" : "Remover imagem"}
              title={isPdf ? "Remover PDF" : "Remover imagem"}
              className={`flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-surface-strong md:size-9 ${FOCUS}`}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-1">
          {/* No celular, este seletor oferece também a câmera. */}
          {imagesEnabled && (
          <input
            ref={fileRef}
            type="file"
            accept={ATTACH_ACCEPT}
            className="hidden"
            tabIndex={-1}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = ""; // permite escolher o mesmo arquivo de novo
              if (file) void attach(file);
            }}
          />
          )}
          {imagesEnabled && (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={sending || preparing}
            aria-label="Anexar imagem ou PDF"
            title="Anexar imagem ou PDF (ou arraste o arquivo para a tela)"
            className={`flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-strong hover:text-text disabled:cursor-not-allowed disabled:opacity-40 md:size-10 ${FOCUS}`}
          >
            <Paperclip size={20} aria-hidden="true" />
          </button>
          )}
          <textarea
            ref={ref}
            rows={1}
            value={text}
            maxLength={MAX_MESSAGE_LENGTH}
            aria-label="Mensagem para o LisBOT"
            placeholder={placeholder}
            onChange={(e) => setText(e.target.value)}
            onPaste={(e) => {
              // Colar um print (Ctrl+V) ou um PDF copiado também anexa o arquivo.
              const pasted = Array.from<File>(e.clipboardData.files).find(
                (f) => f.type.startsWith("image/") || looksLikePdf(f),
              );
              if (pasted && imagesEnabled) {
                e.preventDefault();
                void attach(pasted);
              }
            }}
            onKeyDown={(e) => {
              // isComposing: não enviar enquanto um acento/IME está sendo composto.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            // text-base (16px) evita o zoom automático do iOS ao focar o campo.
            className="max-h-50 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-base leading-6 outline-none [overflow-wrap:anywhere] placeholder:text-muted"
          />
          <button
            type="button"
            onClick={submit}
            disabled={!canSend}
            aria-label="Enviar mensagem"
            title="Enviar mensagem"
            className={`flex size-11 shrink-0 items-center justify-center rounded-full bg-accent text-accent-contrast transition hover:brightness-95 disabled:cursor-not-allowed disabled:bg-surface-strong disabled:text-muted disabled:hover:brightness-100 md:size-10 ${FOCUS}`}
          >
            <ArrowUp size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      {imageError && (
        <p role="alert" className="px-4 pt-2 text-sm text-danger">
          {imageError}
        </p>
      )}
      <p role="status" className="sr-only">
        {preparing ? "Preparando o arquivo…" : image ? (isPdf ? "PDF anexado." : "Imagem anexada.") : ""}
      </p>

      {dragging && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-bg/70 p-6 backdrop-blur-sm"
        >
          <div className="flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-accent bg-surface px-10 py-8 text-center shadow-lg">
            <Paperclip size={28} aria-hidden="true" className="text-muted" />
            <p className="text-lg font-semibold">Solte para anexar</p>
            <p className="text-sm text-muted">Imagem (JPG, PNG ou WebP) ou PDF de até 3 MB</p>
          </div>
        </div>
      )}
    </div>
  );
}
