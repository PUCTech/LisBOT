import { ChatView } from "@/components/chat/ChatView";
import { IMAGES_ENABLED } from "@/lib/api/config";

export default function HomePage() {
  return <ChatView title="Nova conversa" conversationId={null} initialMessages={[]} imagesEnabled={IMAGES_ENABLED} />;
}
