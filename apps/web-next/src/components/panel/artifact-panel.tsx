"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { api } from "@/lib/api";
import type { Diagram } from "@/lib/types";

const MermaidRenderer = dynamic(
  () => import("@/components/artifacts/mermaid-renderer").then(m => ({ default: m.MermaidRenderer })),
  { ssr: false, loading: () => <LoadingSkeleton /> },
);

const MarkdownRenderer = dynamic(
  () => import("@/components/artifacts/markdown-renderer").then(m => ({ default: m.MarkdownRenderer })),
  { loading: () => <LoadingSkeleton /> },
);

function LoadingSkeleton() {
  return (
    <div className="flex items-center justify-center py-16">
      <span className="text-xs text-cream-500 animate-pulse-dot">Loading...</span>
    </div>
  );
}

const MERMAID_TYPES = new Set(["mermaid", "flowchart", "sequence", "classDiagram", "erDiagram", "stateDiagram", "c4", "architecture", "flow"]);

export function ArtifactPanel(props: Record<string, unknown>) {
  const diagramId = props.diagramId as string | undefined;
  const initialContent = props.content as string | undefined;
  const initialTitle = props.title as string | undefined;
  const initialType = props.type as string | undefined;

  const [diagram, setDiagram] = useState<Diagram | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const content = diagram?.content ?? initialContent;
  const title = diagram?.title ?? initialTitle;
  const type = diagram?.type ?? initialType;
  const isMermaid = MERMAID_TYPES.has(type ?? "");

  useEffect(() => {
    if (!diagramId) return;
    setLoading(true);
    api.diagrams.get(diagramId)
      .then(setDiagram)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, [diagramId]);

  if (loading) {
    return <LoadingSkeleton />;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 p-8">
        <span className="text-xs text-fennec-red-400">{error}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-cream-100">{title ?? "Artifact"}</h3>
          {type && <span className="text-[10px] font-mono text-cream-500">{type}</span>}
        </div>
        {diagramId && (
          <span className="text-[10px] text-cream-500 font-mono">#{diagramId.slice(0, 8)}</span>
        )}
      </div>

      {/* Content */}
      {content ? (
        isMermaid ? (
          <MermaidRenderer chart={content} />
        ) : (
          <MarkdownRenderer content={content} showToc />
        )
      ) : (
        <div className="flex items-center justify-center py-12 text-sm text-cream-500">
          No content to display
        </div>
      )}
    </div>
  );
}
