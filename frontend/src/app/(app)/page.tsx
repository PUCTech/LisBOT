import { ChatView } from "@/components/chat/ChatView";
import { IMAGES_ENABLED } from "@/lib/api/config";
import { getSession } from "@/lib/auth/session";

export default function HomePage() {
  // Sem `await`, como no layout: a tela abre na hora e a saudação usa o login quando ele chega.
  const login = getSession()
    .then((s) => s?.login ?? null)
    .catch(() => null);
  return (
    <ChatView
      title="Nova conversa"
      conversationId={null}
      initialMessages={[]}
      imagesEnabled={IMAGES_ENABLED}
      login={login}
    />
  );
}
