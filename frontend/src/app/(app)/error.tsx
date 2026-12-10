"use client";

import { useEffect } from "react";
import { PageFrame } from "@/components/layout/PageFrame";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <PageFrame title="Algo deu errado">
      <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
        <p role="alert" className="max-w-md text-muted">
          Não foi possível carregar esta conversa. Verifique sua conexão e tente novamente.
        </p>
        <button
          type="button"
          onClick={reset}
          className="min-h-11 rounded-xl bg-accent px-5 font-medium text-accent-contrast transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Tentar novamente
        </button>
      </div>
    </PageFrame>
  );
}
