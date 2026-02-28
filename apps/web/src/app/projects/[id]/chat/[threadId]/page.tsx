"use client";

import { use } from "react";
import { ChatLayout } from "@/components/chat/chat-layout";

export default function ProjectChatThreadPage({ params }: { params: Promise<{ id: string; threadId: string }> }) {
  const { id, threadId } = use(params);
  return <ChatLayout projectId={id} threadId={threadId} />;
}
