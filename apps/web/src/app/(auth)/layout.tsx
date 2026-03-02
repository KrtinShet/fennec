"use client";

import type { ReactNode } from "react";

/**
 * Auth layout renders as a fixed full-screen overlay, covering the AppShell
 * that's applied by the root layout. This gives auth pages a clean, centered
 * card appearance without sidebar or header.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex min-h-screen flex-col items-center justify-center bg-bg-page px-4 py-12 overflow-y-auto">
      {/* Logo */}
      <div className="mb-8 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-fennec-red-500 shadow-lg shadow-fennec-red-500/30">
          <span className="text-lg font-bold text-white">F</span>
        </div>
        <span className="text-xl font-semibold text-text-primary">fennec</span>
      </div>

      <div className="w-full max-w-md">
        {children}
      </div>

      <p className="mt-8 text-center text-xs text-text-muted/40">
        Fennec — autonomous AI development platform
      </p>
    </div>
  );
}
