"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

const DiagramEditor = dynamic(
  () => import("@/components/artifacts/diagram-editor").then(m => ({ default: m.DiagramEditor })),
  { ssr: false, loading: () => <LoadingSkeleton /> },
);

const MarkdownEditorDynamic = dynamic(
  () => import("@/components/artifacts/markdown-editor").then(m => ({ default: m.MarkdownEditor })),
  { loading: () => <LoadingSkeleton /> },
);

function LoadingSkeleton() {
  return (
    <div className="flex items-center justify-center py-16">
      <span className="text-xs text-text-muted animate-pulse-dot">Loading...</span>
    </div>
  );
}

const MERMAID_TYPES = new Set(["mermaid", "flowchart", "sequence", "classDiagram", "erDiagram", "stateDiagram", "c4", "architecture", "flow"]);

function getDraftKey(id: string): string {
  return `fennec:artifact-draft:${id}`;
}

function loadDraft(id: string): string | null {
  try {
    return localStorage.getItem(getDraftKey(id));
  } catch {
    return null;
  }
}

function saveDraft(id: string, content: string): void {
  try {
    localStorage.setItem(getDraftKey(id), content);
  } catch {
    // ignore
  }
}

function clearDraft(id: string): void {
  try {
    localStorage.removeItem(getDraftKey(id));
  } catch {
    // ignore
  }
}

export function ArtifactPanel(props: Record<string, unknown>) {
  const diagramId = props.diagramId as string | undefined;
  const initialContent = props.content as string | undefined;
  const initialTitle = props.title as string | undefined;
  const initialType = props.type as string | undefined;
  const projectId = props.projectId as string | undefined;
  const startInEditMode = props.editMode === true;
  const createMode = props.createMode as "diagram" | "document" | undefined;

  const [diagram, setDiagram] = useState<Diagram | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(startInEditMode || !!createMode);
  const [editContent, setEditContent] = useState("");
  const [editTitle, setEditTitle] = useState(initialTitle ?? "");
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saving, setSaving] = useState(false);
  const draftIdRef = useRef(diagramId ?? `new-${Date.now()}`);

  const savedContent = diagram?.content ?? initialContent ?? "";
  const savedTitle = diagram?.title ?? initialTitle ?? "";
  const type = diagram?.type ?? initialType ?? (createMode === "diagram" ? "mermaid" : "markdown");
  const isMermaid = MERMAID_TYPES.has(type);

  // Load diagram from API
  useEffect(() => {
    if (!diagramId) return;
    setLoading(true);
    api.diagrams.get(diagramId)
      .then((d) => {
        setDiagram(d);
        const draft = loadDraft(diagramId);
        if (draft && draft !== d.content) {
          setEditContent(draft);
          setHasUnsavedChanges(true);
          setEditing(true);
        } else {
          setEditContent(d.content);
        }
        setEditTitle(d.title);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, [diagramId]);

  // Initialize for create mode
  useEffect(() => {
    if (createMode) {
      setEditContent("");
      setEditTitle(createMode === "diagram" ? "Untitled Diagram" : "Untitled Document");
      setEditing(true);
    }
  }, [createMode]);

  // Initialize content when not in create mode and no diagram ID
  useEffect(() => {
    if (!createMode && !diagramId && initialContent) {
      setEditContent(initialContent);
      setEditTitle(initialTitle ?? "");
    }
  }, [createMode, diagramId, initialContent, initialTitle]);

  const handleContentChange = useCallback((newContent: string) => {
    setEditContent(newContent);
    setHasUnsavedChanges(true);
    saveDraft(draftIdRef.current, newContent);
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      if (diagramId && diagram) {
        const updated = await api.diagrams.update(diagramId, {
          content: editContent,
          title: editTitle,
        });
        setDiagram(updated);
        clearDraft(diagramId);
      } else if (projectId) {
        const created = await api.diagrams.create({
          projectId,
          title: editTitle,
          type: (isMermaid ? "flowchart" : "architecture") as Diagram["type"],
          content: editContent,
        });
        setDiagram(created);
        draftIdRef.current = created.id;
      }
      setHasUnsavedChanges(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <LoadingSkeleton />;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 p-8">
        <span className="text-xs text-fennec-red-400">{error}</span>
        <button
          onClick={() => setError(null)}
          className="text-[10px] text-text-muted hover:text-text-primary transition-colors"
        >
          Dismiss
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header bar */}
      <div className="flex items-center justify-between border-b border-border-subtle px-5 py-3">
        <div className="flex-1 min-w-0">
          {editing ? (
            <input
              type="text"
              value={editTitle}
              onChange={(e) => {
                setEditTitle(e.target.value);
                setHasUnsavedChanges(true);
              }}
              className="w-full bg-transparent text-sm font-semibold text-text-primary placeholder:text-text-muted focus:outline-none"
              placeholder="Artifact title..."
            />
          ) : (
            <h3 className="truncate text-sm font-semibold text-text-primary">{savedTitle || "Artifact"}</h3>
          )}
          <span className="text-[10px] font-mono text-text-muted">{type}</span>
        </div>

        <div className="flex items-center gap-2 ml-3">
          <button
            onClick={() => {
              if (!editing) {
                setEditContent(savedContent);
                setEditTitle(savedTitle);
              }
              setEditing(!editing);
            }}
            className="rounded-md border border-border-default px-2.5 py-1 text-[10px] text-text-muted hover:text-text-primary hover:border-border-default transition-colors"
          >
            {editing ? "View" : "Edit"}
          </button>

          {editing && (
            <button
              onClick={() => void handleSave()}
              disabled={saving}
              className="relative rounded-md border border-teal-500/40 bg-teal-500/10 px-2.5 py-1 text-[10px] text-teal-400 hover:bg-teal-500/20 transition-colors disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save"}
              {hasUnsavedChanges && !saving && (
                <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-fennec-red-400" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-5">
        {editing ? (
          isMermaid ? (
            <DiagramEditor initialContent={editContent} onChange={handleContentChange} />
          ) : (
            <MarkdownEditorDynamic initialContent={editContent} onChange={handleContentChange} />
          )
        ) : savedContent ? (
          isMermaid ? (
            <MermaidRenderer chart={savedContent} />
          ) : (
            <MarkdownRenderer content={savedContent} showToc />
          )
        ) : (
          <div className="flex items-center justify-center py-12 text-sm text-text-muted">
            No content to display
          </div>
        )}
      </div>
    </div>
  );
}
