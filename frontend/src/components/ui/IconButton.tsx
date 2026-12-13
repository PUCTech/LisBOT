import type { ComponentProps } from "react";

type Variant = "ghost" | "outlined" | "accent";
type Size = "md" | "sm";

const base =
  "flex shrink-0 items-center justify-center rounded-xl transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50";

// A cor do texto fica em cada variante (e não na base): duas classes de cor na
// mesma lista brigam, e quem vence é a ordem no CSS, não a ordem na lista.
const variants: Record<Variant, string> = {
  ghost: "text-text hover:bg-surface-strong",
  outlined: "border border-border bg-bg text-text hover:bg-surface-strong",
  // Ação principal (ex.: "Nova conversa" na barra recolhida).
  accent: "bg-accent text-accent-contrast shadow-sm hover:brightness-95",
};

const sizes: Record<Size, string> = { md: "size-11 md:size-10", sm: "size-9 md:size-8" };

/** Mesmas classes para quem não é <button> (ex.: <Link> com aparência de botão). */
export function iconButtonStyles(variant: Variant = "ghost", size: Size = "md") {
  return `${base} ${sizes[size]} ${variants[variant]}`;
}

type IconButtonProps = ComponentProps<"button"> & {
  /** Texto lido por leitores de tela e exibido como dica (obrigatório). */
  label: string;
  variant?: Variant;
  size?: Size;
};

export function IconButton({
  label,
  variant = "ghost",
  size = "md",
  className = "",
  children,
  ...props
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`${iconButtonStyles(variant, size)} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
