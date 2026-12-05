import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { ChatView } from "@/components/chat/ChatView";
import { PageFrame } from "@/components/layout/PageFrame";
import { IMAGES_ENABLED } from "@/lib/api/config";
import { ApiError } from "@/lib/api/http";
import { getConversation } from "@/lib/api/conversations";
import { listMessages } from "@/lib/api/messages";

// O Next.js 16 exige que a leitura de `params` fique dentro de <Suspense>:
// a moldura da página aparece na hora e o conteúdo chega em seguida.
export default function ChatPage(props: PageProps<"/chat/[id]">) {
  return (
    <Suspense
      fallback={
        <PageFrame title="Carregando…">
          <div />
        </PageFrame>
      }
    >
      <ChatContent params={props.params} />
    </Suspense>
  );
}

async function ChatContent({
  params,
}: {
  params: PageProps<"/chat/[id]">["params"];
}) {
  const { id } = await params;
  const conversationId = Number(id);
  // Id inválido (ex.: /chat/abc) é 404; sem isto a API real responderia 422.
  if (!Number.isInteger(conversationId) || conversationId < 1) notFound();

  let conversation: Awaited<ReturnType<typeof getConversation>>;
  let messages: Awaited<ReturnType<typeof listMessages>> | undefined;
  try {
    conversation = await getConversation(conversationId);
    // Conversa de outra pessoa também é 404: não revela que ela existe.
    if (conversation) messages = await listMessages(conversationId);
  } catch (e) {
    // O back recusou o token: limpa a sessão e volta ao login.
    if (e instanceof ApiError && e.status === 401) redirect("/sessao-expirada");
    throw e;
  }
  if (!conversation || !messages) notFound();

  return (
    <ChatView
      key={conversation.id}
      title={conversation.title}
      conversationId={conversation.id}
      initialMessages={messages}
      imagesEnabled={IMAGES_ENABLED}
    />
  );
}
