"use client";

import { type ReactNode } from "react";
import { useRealtimeSync } from "@/hooks/use-realtime-sync";
import { useKeyboardNav } from "@/hooks/use-keyboard-nav";
import { useAuth } from "@/hooks/use-auth";
import { Sidebar } from "@/components/Sidebar";
import { StatusBar } from "@/components/status-bar";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CommandBar } from "@/components/command-bar";
import { ContextPanel } from "@/components/panel/context-panel";
import { KeyboardHelpModal } from "@/components/keyboard-help-modal";
import { PresenceBar } from "@/components/presence/presence-bar";

export function AppShell({ children }: { children: ReactNode }) {
  const { connected } = useRealtimeSync();
  const { authEnabled } = useAuth();
  useKeyboardNav();

  return (
    <div className="flex h-screen flex-col bg-bg-page">
      <CommandBar />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar />

        <main className="flex flex-1 flex-col overflow-hidden">
          {/* Header */}
          <header className="flex h-12 items-center justify-between border-b border-border-subtle px-5">
            <Breadcrumbs />

            <div className="flex items-center gap-2">
              {authEnabled && <PresenceBar />}
              <button
                onClick={() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }))}
                className="flex items-center gap-1.5 rounded-md border border-border-default bg-bg-surface px-2.5 py-1 text-[11px] text-text-muted transition-colors hover:border-border-default hover:text-text-secondary"
                aria-label="Open command bar"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <span className="font-mono">&#8984;K</span>
              </button>
            </div>
          </header>

          {/* Disconnection banner */}
          {!connected && (
            <div className="flex items-center gap-2 bg-fennec-red-500/15 border-b border-fennec-red-500/20 px-5 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-fennec-red-400" />
              <span className="text-[11px] text-fennec-red-300">
                Daemon disconnected — real-time updates paused
              </span>
            </div>
          )}

          {/* Content */}
          <div className="flex flex-1 flex-col overflow-hidden bg-bg-page">
            {children}
          </div>
        </main>
      </div>

      <ContextPanel />
      <StatusBar connected={connected} />
      <KeyboardHelpModal />
    </div>
  );
}
