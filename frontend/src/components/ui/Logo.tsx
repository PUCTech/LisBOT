// PLACEHOLDER: troque o conteúdo do <svg> pelo grifo remodelado quando
// definirmos o desenho. O tamanho e o uso no resto do app não mudam.
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      role="img"
      aria-label="LisBOT"
    >
      <circle cx="20" cy="20" r="20" fill="var(--accent)" />
      <text
        x="20"
        y="26"
        textAnchor="middle"
        fontSize="18"
        fontWeight="700"
        fill="var(--accent-contrast)"
      >
        L
      </text>
    </svg>
  );
}
