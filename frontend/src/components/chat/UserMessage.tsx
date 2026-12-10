import { ImageOff } from "lucide-react";
import { Markdown } from "./Markdown";

export function UserMessage({
  content,
  image,
  imageNotSaved,
}: {
  content: string;
  image?: { src: string };
  imageNotSaved?: boolean;
}) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] rounded-3xl bg-bubble-user px-5 py-3 [&_p]:whitespace-pre-line">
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
        {content && <Markdown>{content}</Markdown>}
      </div>
    </div>
  );
}
