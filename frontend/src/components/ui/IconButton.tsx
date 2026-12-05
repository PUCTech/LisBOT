import type { ComponentProps } from "react";

type Variant = "ghost" | "outlined";
type Size = "md" | "sm";

const base =
  "flex shrink-0 items-center justify-center rounded-xl text-text transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50";

const variants: Record<Variant, string> = {
  ghost: "hover:bg-surface-strong",
  outlined: "border border-border bg-bg hover:bg-surface-strong",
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
