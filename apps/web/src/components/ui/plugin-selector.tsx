"use client";

import type { PluginInfo } from "@/lib/types";

interface PluginSelectorProps {
  label: string;
  slot: string;
  plugins: PluginInfo[] | undefined;
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  compact?: boolean;
}

export function PluginSelector({ label, plugins, value, onChange, compact }: PluginSelectorProps) {
  if (!plugins || plugins.length <= 1) return null;

  const defaultPlugin = plugins.find((p) => p.isDefault);
  const selectedName = value ?? null;

  return (
    <div>
      {!compact && (
        <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-text-muted">
          {label}
        </label>
      )}
      <div className="flex items-center gap-1 flex-wrap">
        {/* Default option — null value means "use fallback chain" */}
        <button
          type="button"
          onClick={() => onChange(null)}
          className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
            selectedName === null
              ? "bg-teal-100 text-teal-700 border border-teal-300 dark:bg-teal-500/20 dark:text-teal-300 dark:border-teal-500/30"
              : "text-text-muted hover:text-text-secondary hover:bg-bg-elevated border border-transparent"
          }`}
        >
          Default{defaultPlugin ? ` (${defaultPlugin.name})` : ""}
        </button>

        {/* Individual plugin options */}
        {plugins.map((p) => (
          <button
            key={p.name}
            type="button"
            onClick={() => onChange(p.name)}
            className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
              selectedName === p.name
                ? "bg-stone-200 text-stone-700 border border-stone-300 dark:bg-text-secondary/15 dark:text-text-secondary dark:border-text-secondary/30"
                : "text-text-muted hover:text-text-secondary hover:bg-bg-elevated border border-transparent"
            }`}
            title={`v${p.version}`}
          >
            {p.name}
          </button>
        ))}
      </div>
    </div>
  );
}
