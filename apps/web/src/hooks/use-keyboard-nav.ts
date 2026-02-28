"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Global keyboard shortcuts for navigation.
 *
 * Two-key combos (vim-style):
 *   g d  → Mission Control (dashboard)
 *   g p  → Projects
 *   g c  → Chat
 *   g t  → Terminal
 *   g s  → Settings
 *   g $  → Costs
 *
 * Single-key:
 *   ?    → Toggle command bar (same as Cmd+K)
 *
 * Ignored when focus is in an input, textarea, or contentEditable element.
 */

const NAV_MAP: Record<string, string> = {
  d: "/",
  p: "/projects",
  c: "/chat",
  t: "/terminal",
  s: "/settings",
  $: "/costs",
};

function isEditable(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return false;
}

export function useKeyboardNav() {
  const router = useRouter();
  const pendingG = useRef(false);
  const pendingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetPending = useCallback(() => {
    pendingG.current = false;
    if (pendingTimeout.current) {
      clearTimeout(pendingTimeout.current);
      pendingTimeout.current = null;
    }
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (isEditable(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key;

      // ? → open command bar
      if (key === "?") {
        e.preventDefault();
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "k", metaKey: true }),
        );
        resetPending();
        return;
      }

      // First key: g
      if (key === "g" && !pendingG.current) {
        pendingG.current = true;
        pendingTimeout.current = setTimeout(resetPending, 800);
        return;
      }

      // Second key after g
      if (pendingG.current) {
        resetPending();
        const dest = NAV_MAP[key];
        if (dest) {
          e.preventDefault();
          router.push(dest);
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      resetPending();
    };
  }, [router, resetPending]);
}
