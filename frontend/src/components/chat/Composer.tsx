"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, ImagePlus, X } from "lucide-react";
import { IMAGE_TYPES, MAX_MESSAGE_LENGTH } from "@/lib/api/limits";
import { ImageError, prepareImage } from "@/lib/prepare-image";

const MAX_HEIGHT = 200; // px: depois disso o campo passa a rolar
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
  /** false quando o back-end ainda não aceita imagem: some o botão e o colar. */
  imagesEnabled?: boolean;
}) {
  const [text, setText] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [seenNonce, setSeenNonce] = useState(restore?.nonce);
  if (restore && restore.nonce !== seenNonce) {
    setSeenNonce(restore.nonce);
    setText((current) => current || restore.text);
    setImage((current) => current ?? restore.image ?? null);
  }
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const canSend = (text.trim().length > 0 || image !== null) && !sending && !preparing;

  // Miniatura da imagem anexada; o endereço temporário é liberado ao trocar/sair.
  const preview = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]);
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  // Cresce com o texto, até MAX_HEIGHT.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
  }, [text]);

  // Foco automático só com mouse/teclado: no celular abriria o teclado à toa.
  useEffect(() => {
    if (autoFocus && window.matchMedia("(pointer: fine)").matches) {
      ref.current?.focus();
    }
  }, [autoFocus]);

  async function attach(file: File) {
    setImageError(null);
    setPreparing(true);
    try {
      setImage(await prepareImage(file));
    } catch (e) {
      setImageError(e instanceof ImageError ? e.message : "Não foi possível anexar a imagem.");
    } finally {
      setPreparing(false);
    }
  }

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
      <div className="rounded-3xl border border-border bg-surface p-2 focus-within:ring-2 focus-within:ring-focus">
        {preview && image && (
          <div className="flex items-center gap-3 px-2 pb-2 pt-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview}
              alt="Pré-visualização da imagem anexada"
              className="size-16 rounded-xl border border-border object-cover"
            />
            <span className="min-w-0 flex-1 truncate text-sm text-muted">
              Imagem anexada · {Math.max(1, Math.round(image.size / 1024))} KB
            </span>
            <button
              type="button"
              onClick={() => setImage(null)}
              aria-label="Remover imagem"
              title="Remover imagem"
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
            accept={IMAGE_TYPES.join(",")}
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
            aria-label="Anexar imagem"
            title="Anexar imagem"
            className={`flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-strong hover:text-text disabled:cursor-not-allowed disabled:opacity-40 md:size-10 ${FOCUS}`}
          >
            <ImagePlus size={20} aria-hidden="true" />
          </button>
          )}
          <textarea
            ref={ref}
            rows={1}
            value={text}
            maxLength={MAX_MESSAGE_LENGTH}
            aria-label="Mensagem para o LisBOT"
            placeholder="Pergunte sobre o pseudocódigo ou um algoritmo da aula…"
            onChange={(e) => setText(e.target.value)}
            onPaste={(e) => {
              // Colar um print (Ctrl+V) também anexa a imagem.
              const pasted = Array.from<File>(e.clipboardData.files).find((f) =>
                f.type.startsWith("image/"),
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
            className="max-h-50 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-base leading-6 outline-none placeholder:text-muted"
          />
          <button
            type="button"
            onClick={submit}
            disabled={!canSend}
            aria-label="Enviar mensagem"
            title="Enviar mensagem"
            className={`flex size-11 shrink-0 items-center justify-center rounded-full bg-accent text-accent-contrast transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40 md:size-10 ${FOCUS}`}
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
        {preparing ? "Preparando a imagem…" : image ? "Imagem anexada." : ""}
      </p>
    </div>
  );
}
