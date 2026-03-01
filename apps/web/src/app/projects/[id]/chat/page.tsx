"use client";

import { use, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { ChatLayout } from "@/components/chat/chat-layout";

export default function ProjectChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const prefillMessage = searchParams.get("message") ?? "";
  const clearedRef = useRef(false);

  // Clear ?message from URL without triggering navigation
  useEffect(() => {
    if (prefillMessage && !clearedRef.current) {
      clearedRef.current = true;
      const url = new URL(window.location.href);
      url.searchParams.delete("message");
      window.history.replaceState({}, "", url.toString());
    }
  }, []); // only on mount

  return <ChatLayout projectId={id} initialMessage={prefillMessage || undefined} />;
}
