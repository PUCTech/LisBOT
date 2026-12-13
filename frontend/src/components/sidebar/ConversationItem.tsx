"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { Archive, ArchiveRestore, Check, MoreHorizontal, Pencil, Trash2, X } from "lucide-react";
import { MAX_TITLE_LENGTH } from "@/lib/api/limits";
import { SESSION_EXPIRED_URL } from "@/lib/auth/constants";
import {
  deleteConversationAction,
  renameConversationAction,
  setArchivedAction,
  type ConversationActionResult,
} from "@/lib/api/conversation-actions";
import type { Conversation } from "@/types/conversation";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
const MENU_WIDTH = 176;
const MENU_HEIGHT = 140; // 3 itens de 44px + respiro (usado para decidir se abre para cima)

type Item = { label: string; icon: React.ReactNode; danger?: boolean; onSelect: () => void };

export function ConversationItem({
  conversation,
  active,
  onNavigate,
  onNotify,
}: {
  conversation: Conversation;
  active: boolean;
  onNavigate: () => void;
  /** Mensagem para o leitor de tela (região "status" da lista). */
  onNotify: (message: string) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [menu, setMenu] = useState<{ top: number; left: number } | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const dialogTitleId = useId();

  const { id, title, archived, archiveOnly } = conversation;

  // ---------- Menu ----------
  function openMenu() {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const top = Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - MENU_HEIGHT - 8));
    const left = Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8));
    setMenu({ top, left });
  }

  function closeMenu(restoreFocus = false) {
    setMenu(null);
    if (restoreFocus) requestAnimationFrame(() => triggerRef.current?.focus());
  }

  useEffect(() => {
    if (!menu) return;
    menuRef.current?.querySelector<HTMLElement>("button")?.focus();
    function onPointerDown(e: PointerEvent) {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !triggerRef.current?.contains(t)) setMenu(null);
    }
    const close = () => setMenu(null);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [menu]);

  function onMenuKeyDown(e: React.KeyboardEvent) {
    const items: HTMLElement[] = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>("button") ?? [],
    );
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeMenu(true);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(i + 1) % items.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(i - 1 + items.length) % items.length]?.focus();
    } else if (e.key === "Tab") {
      closeMenu();
    }
  }

  // ---------- Ações ----------
  function finish(result: ConversationActionResult, doneMessage: string, onOk?: () => void) {
    if (result.ok) {
      setError(null);
      onNotify(doneMessage);
      onOk?.();
    } else if (result.expired) {
      window.location.assign(SESSION_EXPIRED_URL);
    } else {
      setError(result.error);
    }
  }

  /** Depois de sumir da lista, o foco vai para "Nova conversa" (o item desapareceu). */
  function leaveConversation() {
    if (active) {
      onNavigate(); // fecha a gaveta no celular
      router.push("/");
    }
    requestAnimationFrame(() => document.getElementById("nova-conversa-link")?.focus());
  }

  function toggleArchive() {
    startTransition(async () => {
      const result = await setArchivedAction(id, !archived);
      finish(result, archived ? "Conversa desarquivada." : "Conversa arquivada.", () => {
        if (!archived) leaveConversation();
      });
    });
  }

  function confirmDelete() {
    startTransition(async () => {
      const result = await deleteConversationAction(id);
      if (result.ok) setConfirmingDelete(false);
      finish(result, "Conversa excluída.", leaveConversation);
    });
  }

  function saveRename(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = inputRef.current?.value ?? "";
    startTransition(async () => {
      const result = await renameConversationAction(id, value);
      if (result.ok) setRenaming(false);
      finish(result, "Conversa renomeada.", () => {
        requestAnimationFrame(() => triggerRef.current?.focus());
      });
    });
  }

  // Seleciona o texto ao entrar no modo de renomear.
  useEffect(() => {
    if (renaming) inputRef.current?.select();
  }, [renaming]);

  // Abre/fecha o diálogo nativo de confirmação (foco preso e Esc já vêm prontos).
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirmingDelete && !dialog.open) dialog.showModal();
    if (!confirmingDelete && dialog.open) dialog.close();
  }, [confirmingDelete]);

  const allItems: Item[] = [
    {
      label: "Renomear",
      icon: <Pencil size={16} />,
      onSelect: () => {
        setError(null);
        setRenaming(true);
      },
    },
    {
      label: archived ? "Desarquivar" : "Arquivar",
      icon: archived ? <ArchiveRestore size={16} /> : <Archive size={16} />,
      onSelect: toggleArchive,
    },
    {
      label: "Excluir",
      icon: <Trash2 size={16} />,
      danger: true,
      onSelect: () => {
        setError(null);
        setConfirmingDelete(true);
      },
    },
  ];
  // Com o back real, só arquivar existe (e uma conversa arquivada fica sem menu).
  const items = archiveOnly
    ? allItems.filter((item) => item.label === "Arquivar")
    : allItems;

  // ---------- Renderização ----------
  if (renaming) {
    return (
      <li>
        <form onSubmit={saveRename} className="flex items-center gap-1 px-1">
          <label htmlFor={`rename-${id}`} className="sr-only">
            Novo título da conversa
          </label>
          <input
            ref={inputRef}
            id={`rename-${id}`}
            defaultValue={title}
            maxLength={MAX_TITLE_LENGTH}
            autoFocus
            required
            disabled={pending}
            aria-describedby={error ? errorId : undefined}
            aria-invalid={error ? true : undefined}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                setRenaming(false);
                setError(null);
                requestAnimationFrame(() => triggerRef.current?.focus());
              }
            }}
            // text-base (16px): abaixo disso o iOS dá zoom ao focar.
            className={`h-11 min-w-0 flex-1 rounded-xl border border-border bg-bg px-3 text-base text-text md:h-9 md:text-sm ${FOCUS}`}
          />
          <button
            type="submit"
            aria-label="Salvar título"
            title="Salvar"
            disabled={pending}
            className={`flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-surface-strong disabled:opacity-50 md:size-9 ${FOCUS}`}
          >
            <Check size={18} />
          </button>
          <button
            type="button"
            aria-label="Cancelar"
            title="Cancelar"
            disabled={pending}
            onClick={() => {
              setRenaming(false);
              setError(null);
              requestAnimationFrame(() => triggerRef.current?.focus());
            }}
            className={`flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-surface-strong disabled:opacity-50 md:size-9 ${FOCUS}`}
          >
            <X size={18} />
          </button>
        </form>
        {error && (
          <p id={errorId} role="alert" className="px-3 pt-1 text-xs text-danger">
            {error}
          </p>
        )}
      </li>
    );
  }

  const href = `/chat/${id}`;
  return (
    <li>
      <div
        className={`group flex items-center rounded-xl transition-colors ${
          active ? "bg-bg shadow-sm ring-1 ring-border" : "hover:bg-surface-strong"
        } ${pending ? "opacity-60" : ""}`}
      >
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          title={title}
          onClick={onNavigate}
          className={`flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 text-sm md:min-h-0 ${FOCUS} ${
            active ? "font-medium" : ""
          }`}
        >
          {/* Marcador "º": anel que fica preenchido na conversa ativa. */}
          <span
            aria-hidden="true"
            className={`size-2 shrink-0 rounded-full border-2 ${
              active ? "border-accent bg-accent" : "border-muted"
            }`}
          />
          <span className="truncate">{title}</span>
        </Link>
        {items.length > 0 && (
          <button
            ref={triggerRef}
            type="button"
            aria-label={`Opções da conversa: ${title}`}
            aria-haspopup="menu"
            aria-expanded={menu !== null}
            disabled={pending}
            onClick={() => (menu ? closeMenu() : openMenu())}
            // No computador o botão só aparece ao passar o mouse ou focar; no
            // celular fica sempre visível (não existe "passar o mouse").
            className={`flex size-11 shrink-0 items-center justify-center rounded-xl text-muted hover:text-text md:size-8 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 md:aria-expanded:opacity-100 ${FOCUS}`}
          >
            <MoreHorizontal size={18} />
          </button>
        )}
      </div>

      {error && !confirmingDelete && (
        <p role="alert" className="px-3 pt-1 text-xs text-danger">
          {error}
        </p>
      )}

      {menu &&
        createPortal(
          <ul
            ref={menuRef}
            role="menu"
            aria-label={`Opções da conversa: ${title}`}
            onKeyDown={onMenuKeyDown}
            style={{ top: menu.top, left: menu.left, width: MENU_WIDTH }}
            className="fixed z-50 rounded-xl border border-border bg-surface p-1 shadow-xl"
          >
            {items.map((item) => (
              <li key={item.label} role="none">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeMenu();
                    item.onSelect();
                  }}
                  className={`flex h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-surface-strong md:h-9 ${FOCUS} ${
                    item.danger ? "text-danger" : "text-text"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              </li>
            ))}
          </ul>,
          document.body,
        )}

      <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        onClose={() => setConfirmingDelete(false)}
        // Esc fecha só o diálogo: sem isto a gaveta do celular também fecharia.
        onKeyDown={(e) => {
          if (e.key === "Escape") e.stopPropagation();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-border bg-surface p-6 text-text shadow-xl backdrop:bg-black/50"
      >
        <h2 id={dialogTitleId} className="text-lg font-semibold">
          Excluir conversa?
        </h2>
        <p className="mt-2 text-sm text-muted">
          “<span className="break-words text-text">{title}</span>” e todas as suas mensagens serão
          apagadas. Esta ação não pode ser desfeita.
        </p>
        {error && confirmingDelete && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            disabled={pending}
            onClick={() => {
              setConfirmingDelete(false);
              setError(null);
            }}
            className={`h-11 rounded-xl border border-border px-4 text-sm font-medium hover:bg-surface-strong disabled:opacity-50 ${FOCUS}`}
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={confirmDelete}
            className={`h-11 rounded-xl bg-danger px-4 text-sm font-medium text-bg hover:brightness-95 disabled:opacity-50 ${FOCUS}`}
          >
            {pending ? "Excluindo…" : "Excluir"}
          </button>
        </div>
      </dialog>
    </li>
  );
}
