"use client";

import { Badge } from "@/components/ui";
import type { FennecDocument } from "@/lib/types";

const TYPE_LABELS: Record<string, string> = {
  markdown: "MD",
  mermaid: "Diagram",
  spec: "Spec",
  adr: "ADR",
  runbook: "Runbook",
};

const TYPE_ORDER = ["markdown", "spec", "adr", "runbook", "mermaid"];

interface DocumentTreeProps {
  documents: FennecDocument[];
  selectedId: string | null;
  onSelect: (doc: FennecDocument) => void;
  onNew: (type: string) => void;
}

export function DocumentTree({ documents, selectedId, onSelect, onNew }: DocumentTreeProps) {
  // Group documents by type
  const grouped = new Map<string, FennecDocument[]>();
  for (const doc of documents) {
    const existing = grouped.get(doc.type) ?? [];
    existing.push(doc);
    grouped.set(doc.type, existing);
  }

  // Sort groups by TYPE_ORDER
  const sortedTypes = [...grouped.keys()].sort((a, b) => {
    const ai = TYPE_ORDER.indexOf(a);
    const bi = TYPE_ORDER.indexOf(b);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });

  return (
    <div className="flex h-full flex-col">
      {/* New button */}
      <div className="border-b border-border-default px-3 py-3">
        <div className="relative">
          <select
            className="w-full appearance-none rounded-lg bg-teal-500/15 px-3 py-1.5 text-xs font-medium text-teal-300 border border-teal-500/20 cursor-pointer hover:bg-teal-500/25 transition-colors"
            value=""
            onChange={(e) => {
              if (e.target.value) onNew(e.target.value);
            }}
          >
            <option value="" disabled>+ New Document</option>
            <option value="markdown">Markdown</option>
            <option value="spec">Spec</option>
            <option value="adr">ADR</option>
            <option value="runbook">Runbook</option>
            <option value="mermaid">Mermaid Diagram</option>
          </select>
        </div>
      </div>

      {/* Document tree */}
      <div className="flex-1 overflow-y-auto px-2 py-2">
        {sortedTypes.length === 0 ? (
          <p className="px-2 py-8 text-center text-xs text-text-muted/60">No documents yet</p>
        ) : (
          sortedTypes.map((type) => {
            const docs = grouped.get(type) ?? [];
            return (
              <div key={type} className="mb-3">
                <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted/50">
                  {TYPE_LABELS[type] ?? type}
                </p>
                {docs.map((doc) => (
                  <button
                    key={doc.id}
                    onClick={() => onSelect(doc)}
                    className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                      selectedId === doc.id
                        ? "bg-bg-elevated text-text-primary"
                        : "text-text-secondary hover:bg-bg-sunken hover:text-text-secondary"
                    }`}
                  >
                    <span className="flex-1 truncate">{doc.title}</span>
                    <Badge variant="outline" size="sm">{TYPE_LABELS[doc.type] ?? doc.type}</Badge>
                  </button>
                ))}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
