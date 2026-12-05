import Link from "next/link";
import { PageFrame } from "@/components/layout/PageFrame";

export default function AppNotFound() {
  return (
    <PageFrame title="Conversa não encontrada">
      <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="max-w-md text-muted">Esta conversa não existe ou foi removida.</p>
        <Link
          href="/"
          className="flex min-h-11 items-center rounded-xl bg-accent px-5 font-medium text-accent-contrast transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Começar uma nova conversa
        </Link>
      </div>
    </PageFrame>
  );
}
