import { GRYPHON_PATH } from "./logoPath";

/** O grifo do LisBOT num círculo dourado (o mesmo desenho do ícone da aba, src/app/icon.svg). */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="LisBOT">
      <circle cx="50" cy="50" r="50" fill="#F2B705" />
      <path
        d={GRYPHON_PATH}
        fill="#2A2116"
        fillRule="evenodd"
        transform="translate(15 13) scale(0.7)"
      />
    </svg>
  );
}
