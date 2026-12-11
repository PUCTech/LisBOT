import { FileText, ImageOff } from "lucide-react";
import { Markdown } from "./Markdown";

export function UserMessage({
  content,
  image,
  imageNotSaved,
  pdf,
  pdfNotSaved,
}: {
  content: string;
  image?: { src: string };
  imageNotSaved?: boolean;
  pdf?: { name: string };
  pdfNotSaved?: boolean;
}) {
  return (
    <div className="flex justify-end">
      {/* overflow-wrap: anywhere quebra palavras e links longos (ex.: "aaaa…")
          em vez de deixá-los vazar da bolha. */}
      <div className="min-w-0 max-w-[85%] rounded-3xl bg-bubble-user px-5 py-3 [overflow-wrap:anywhere] [&_p]:whitespace-pre-line">
        <span className="sr-only">Você:</span>
        {image && (
          <a
            href={image.src}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Abrir a imagem enviada em uma nova aba"
            className={`block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
              content ? "mb-3" : ""
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.src}
              alt="Imagem enviada por você"
              className="max-h-72 max-w-full rounded-2xl object-contain"
            />
          </a>
        )}
        {!image && imageNotSaved && (
          <p className="flex items-center gap-2 text-sm text-muted">
            <ImageOff size={16} aria-hidden="true" />
            Imagem (não salva)
          </p>
        )}
        {pdf && (
          <p
            className={`flex min-w-0 items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2 text-sm ${
              content ? "mb-3" : ""
            }`}
          >
            <FileText size={18} aria-hidden="true" className="shrink-0 text-muted" />
            <span className="sr-only">PDF enviado:</span>
            <span className="min-w-0 truncate">{pdf.name}</span>
          </p>
        )}
        {!pdf && pdfNotSaved && (
          <p className="flex items-center gap-2 text-sm text-muted">
            <FileText size={16} aria-hidden="true" />
            PDF (não salvo)
          </p>
        )}
        {content && <Markdown>{content}</Markdown>}
      </div>
    </div>
  );
}
