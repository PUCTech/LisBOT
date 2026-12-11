import { Suspense } from "react";
import { Sidebar } from "@/components/sidebar/Sidebar";
import { SidebarProvider } from "@/components/sidebar/SidebarProvider";
import type { Conversation } from "@/types/conversation";
import type { SessionUser } from "@/types/user";
import { ExpiryWatcher } from "./ExpiryWatcher";
import { MainArea } from "./MainArea";

export function AppShell({
  conversations,
  user,
  children,
}: {
  conversations: Promise<Conversation[] | null | "expired">;
  user: Promise<SessionUser | null>;
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-contrast"
      >
        Pular para o conteúdo
      </a>
      <Suspense fallback={null}>
        <ExpiryWatcher conversations={conversations} />
      </Suspense>
      {/* relative + overflow-hidden: a página nunca rola, nem com um elemento
          absoluto escapando; só a área das mensagens rola (PageFrame). */}
      <div className="relative flex h-dvh overflow-hidden">
        <Sidebar conversations={conversations} user={user} />
        {/* Cada página monta seu próprio conteúdo com <PageFrame>. */}
        <MainArea>{children}</MainArea>
      </div>
    </SidebarProvider>
  );
}
