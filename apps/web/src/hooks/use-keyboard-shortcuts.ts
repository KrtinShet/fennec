"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSidebar } from "@/contexts/sidebar-context";
import { useWorkspace } from "@/contexts/workspace-context";

interface Shortcut {
  /** Key to match (lowercase), e.g. "k", "b", "n" */
  key: string;
  /** Requires metaKey (Mac) or ctrlKey (Windows/Linux) */
  meta?: boolean;
  /** Action to run */
  action: () => void;
  /** Human-readable description */
  description: string;
}

export function useKeyboardShortcuts() {
  const router = useRouter();
  const { toggle: toggleSidebar } = useSidebar();
  const { workspaces, setCurrentWorkspace } = useWorkspace();

  useEffect(() => {
    const shortcuts: Shortcut[] = [
      {
        key: "k",
        meta: true,
        description: "Open command bar",
        action: () => {
          // Command bar already listens for Cmd+K via its own useEffect.
          // No additional dispatch needed -- the event will propagate there.
        },
      },
      {
        key: "b",
        meta: true,
        description: "Toggle sidebar",
        action: () => toggleSidebar(),
      },
      {
        key: "n",
        meta: true,
        description: "New thread",
        action: () => router.push("/chat"),
      },
      {
        key: "t",
        meta: true,
        description: "Toggle terminal panel",
        action: () => {
          document.dispatchEvent(new CustomEvent("fennec:toggle-terminal"));
        },
      },
      {
        key: "Escape",
        meta: false,
        description: "Close any open panel/dialog",
        action: () => {
          document.dispatchEvent(new CustomEvent("fennec:escape"));
        },
      },
    ];

    function handleKeyDown(e: KeyboardEvent) {
      // Skip if user is typing in an input, textarea, or contenteditable
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        // Still allow Escape to work inside inputs
        if (e.key !== "Escape") return;
      }

      // Handle Cmd+1-9 for workspace switching
      if ((e.metaKey || e.ctrlKey) && e.key >= "1" && e.key <= "9") {
        const index = parseInt(e.key, 10) - 1;
        if (index < workspaces.length) {
          e.preventDefault();
          setCurrentWorkspace(workspaces[index]);
        }
        return;
      }

      for (const shortcut of shortcuts) {
        const metaMatch = shortcut.meta
          ? e.metaKey || e.ctrlKey
          : !e.metaKey && !e.ctrlKey;

        if (e.key.toLowerCase() === shortcut.key.toLowerCase() && metaMatch) {
          // Don't preventDefault for Cmd+K -- let it propagate to command bar
          if (shortcut.key !== "k") {
            e.preventDefault();
          }
          shortcut.action();
          return;
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [router, toggleSidebar, workspaces, setCurrentWorkspace]);
}
