"use client";

import { usePathname, useRouter } from "next/navigation";
import { usePermissions } from "@/hooks/use-auth";
import type { ReactNode } from "react";

const TABS = [
  { id: "general", label: "General", href: "/settings", minRole: null },
  { id: "organization", label: "Organization", href: "/settings/organization", minRole: "admin" as const },
  { id: "team", label: "Team", href: "/settings/team", minRole: "admin" as const },
  { id: "api-keys", label: "API Keys", href: "/settings/api-keys", minRole: null },
];

function useActiveTab(pathname: string): string {
  if (pathname.startsWith("/settings/organization")) return "organization";
  if (pathname.startsWith("/settings/team")) return "team";
  if (pathname.startsWith("/settings/api-keys")) return "api-keys";
  return "general";
}

export default function SettingsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const activeTab = useActiveTab(pathname);
  const { allowed: isAdmin } = usePermissions("admin");

  const visibleTabs = TABS.filter((tab) => {
    if (!tab.minRole) return true;
    if (tab.minRole === "admin") return isAdmin;
    return true;
  });

  return (
    <div className="flex flex-1 overflow-hidden">
      {/* Vertical tab nav */}
      <nav className="w-48 shrink-0 border-r border-border-default bg-bg-page py-6 px-3">
        <h2 className="mb-4 px-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
          Settings
        </h2>
        <ul className="space-y-0.5">
          {visibleTabs.map((tab) => (
            <li key={tab.id}>
              <button
                onClick={() => router.push(tab.href)}
                className={`w-full rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? "bg-bg-elevated text-text-primary"
                    : "text-text-muted hover:bg-bg-surface hover:text-text-secondary"
                }`}
              >
                {tab.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto">
        {children}
      </div>
    </div>
  );
}
