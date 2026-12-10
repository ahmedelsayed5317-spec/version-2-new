import type { Metadata } from "next";

import { ChatRoom } from "@/components/chat/ChatRoom";

export const metadata: Metadata = {
  title: "المساعد — بصمة",
  description: "مساعد بصمة للرد على أسئلة خط المعالجة وروابط OBS.",
};

export default function ChatPage() {
  return <ChatRoom />;
}
