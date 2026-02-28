"use client";

import { use } from "react";
import { ChatLayout } from "@/components/chat/chat-layout";

export default function ChatThreadPage({ params }: { params: Promise<{ threadId: string }> }) {
  const { threadId } = use(params);
  return <ChatLayout threadId={threadId} />;
}
