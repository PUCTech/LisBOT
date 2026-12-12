import { AppShell } from "@/components/layout/AppShell";
import { listConversations } from "@/lib/api/conversations";
import { ApiError } from "@/lib/api/http";
import { getSession } from "@/lib/auth/session";

// A Gemini pode levar mais de um minuto para responder. Na Vercel, a Server
// Action de enviar mensagem herda este limite (até 300 s no plano grátis, com
// Fluid compute). O apiFetch desiste em 240 s (config.ts), então os dois combinam.
export const maxDuration = 240;

export default function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Sem `await`: a lista chega em segundo plano e a barra lateral a lê dentro
  // de um <Suspense>. Assim a tela abre na hora, mesmo com a API real
  // (mais lenta) e com Cache Components. `null` = falha ao carregar.
  // "expired" = o back recusou o token: a barra lateral leva ao login.
  const conversations = listConversations().catch((e) =>
    e instanceof ApiError && e.status === 401 ? ("expired" as const) : null,
  );
  // Mesmo padrão: quem está logado também chega em segundo plano.
  const user = getSession()
    .then((s) => (s ? { userId: s.userId, login: s.login } : null))
    .catch(() => null);
  return (
    <AppShell conversations={conversations} user={user}>
      {children}
    </AppShell>
  );
}
