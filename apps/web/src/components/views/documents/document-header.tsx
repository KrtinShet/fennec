"use client";

import { useState } from "react";
import { Badge, Button } from "@/components/ui";
import type { FennecDocument } from "@/lib/types";

const TYPE_LABELS: Record<string, string> = {
  markdown: "Markdown",
  mermaid: "Mermaid",
  spec: "Spec",
  adr: "ADR",
  runbook: "Runbook",
};

interface DocumentHeaderProps {
  document: FennecDocument;
  hasChanges: boolean;
  onSave: () => void;
  onDelete: () => void;
  onTitleChange: (title: string) => void;
  onVersionsOpen: () => void;
  saving?: boolean;
}

export function DocumentHeader({
  document,
  hasChanges,
  onSave,
  onDelete,
  onTitleChange,
  onVersionsOpen,
  saving = false,
}: DocumentHeaderProps) {
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(document.title);

  const commitTitle = () => {
    setEditing(false);
    if (titleDraft.trim() && titleDraft !== document.title) {
      onTitleChange(titleDraft.trim());
    } else {
      setTitleDraft(document.title);
    }
  };

  return (
    <div className="flex items-center gap-3 border-b border-border-default px-4 py-2.5">
      {/* Title */}
      <div className="flex-1 min-w-0">
        {editing ? (
          <input
            autoFocus
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitTitle();
              if (e.key === "Escape") { setTitleDraft(document.title); setEditing(false); }
            }}
            className="w-full bg-transparent text-sm font-medium text-text-primary focus:outline-none border-b border-teal-500/40 pb-0.5"
          />
        ) : (
          <button
            onClick={() => { setTitleDraft(document.title); setEditing(true); }}
            className="text-sm font-medium text-text-primary hover:text-text-primary truncate block"
          >
            {document.title}
          </button>
        )}
      </div>

      {/* Meta */}
      <Badge variant="outline">{TYPE_LABELS[document.type] ?? document.type}</Badge>

      <button
        onClick={onVersionsOpen}
        className="text-[11px] font-mono text-text-muted/60 hover:text-text-secondary transition-colors"
      >
        v{document.version}
      </button>

      {/* Actions */}
      <Button
        size="sm"
        variant="secondary"
        onClick={onSave}
        disabled={!hasChanges || saving}
      >
        {saving ? "Saving..." : "Save"}
      </Button>

      <Button size="sm" variant="danger" onClick={onDelete}>
        Delete
      </Button>
    </div>
  );
}
