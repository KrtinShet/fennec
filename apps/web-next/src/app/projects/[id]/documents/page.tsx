"use client";

import { use } from "react";
import { useDiagrams } from "@/hooks/use-queries";
import { usePanelState } from "@/hooks/use-panel";
import { relativeTime } from "@/lib/format";
import { Badge, Button, Card, EmptyState, SectionHeader } from "@/components/ui";
import type { DiagramType } from "@/lib/types";

const TYPE_LABELS: Record<DiagramType, string> = {
  flowchart: "Flowchart",
  sequence: "Sequence",
  classDiagram: "Class",
  erDiagram: "ER",
  architecture: "Architecture",
};

export default function DocumentsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: diagrams, isLoading } = useDiagrams(id);
  const { openPanel } = usePanelState();

  const diagramList = diagrams ?? [];

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-4xl space-y-5 px-6 py-6">
        <SectionHeader
          title="Documents"
          count={diagramList.length}
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                openPanel("artifact", {
                  createMode: "diagram",
                  projectId: id,
                  panelTitle: "New Diagram",
                })
              }
            >
              New Diagram
            </Button>
          }
        />

        {/* List */}
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="h-14 animate-shimmer">{" "}</Card>
            ))}
          </div>
        ) : diagramList.length === 0 ? (
          <EmptyState
            title="No documents"
            description="Create diagrams and documents for this project"
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  openPanel("artifact", {
                    createMode: "diagram",
                    projectId: id,
                    panelTitle: "New Diagram",
                  })
                }
              >
                Create First Diagram
              </Button>
            }
          />
        ) : (
          <div className="space-y-1.5">
            {diagramList.map((diagram) => (
              <Card
                key={diagram.id}
                hover
                className="px-4 py-3"
                onClick={() =>
                  openPanel("artifact", {
                    diagramId: diagram.id,
                    title: diagram.title,
                    type: diagram.type,
                    content: diagram.content,
                    projectId: id,
                    panelTitle: diagram.title,
                  })
                }
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-cream-200 truncate">
                      {diagram.title}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="outline">
                      {TYPE_LABELS[diagram.type] ?? diagram.type}
                    </Badge>
                    <span className="font-mono text-[10px] text-cream-500/40 tabular-nums">
                      {relativeTime(diagram.updatedAt)}
                    </span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
