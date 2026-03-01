"use client";

import { relativeTime } from "@/lib/format";
import type { DocumentVersion } from "@/lib/types";

interface VersionHistoryProps {
  versions: DocumentVersion[];
  currentVersion: number;
  onSelect: (version: DocumentVersion) => void;
  onClose: () => void;
}

export function VersionHistory({ versions, currentVersion, onSelect, onClose }: VersionHistoryProps) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border-default px-4 py-3">
        <h3 className="text-xs font-semibold text-text-secondary">Version History</h3>
        <button
          onClick={onClose}
          className="text-xs text-text-muted hover:text-text-secondary transition-colors"
        >
          Close
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {/* Current version */}
        <div className="rounded-lg bg-teal-500/10 border border-teal-500/20 px-3 py-2 mb-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-teal-300">v{currentVersion}</span>
            <span className="text-[10px] text-text-muted/60">current</span>
          </div>
        </div>

        {/* Past versions */}
        {versions.map((v) => (
          <button
            key={v.id}
            onClick={() => onSelect(v)}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-bg-sunken transition-colors mb-0.5"
          >
            <span className="text-xs font-medium text-text-secondary">v{v.version}</span>
            <span className="text-[10px] text-text-muted/50 font-mono">{relativeTime(v.createdAt)}</span>
          </button>
        ))}

        {versions.length === 0 && (
          <p className="py-8 text-center text-xs text-text-muted/50">No previous versions</p>
        )}
      </div>
    </div>
  );
}
