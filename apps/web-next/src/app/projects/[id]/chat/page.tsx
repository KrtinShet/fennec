"use client";

import { use } from "react";
import { ChatLayout } from "@/components/chat/chat-layout";

export default function ProjectChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <ChatLayout projectId={id} />;
}
