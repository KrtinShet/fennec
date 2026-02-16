"use client";

import { useState } from "react";
import {
  Pencil,
  Plus,
  Trash2,
  Loader2,
  FileText,
  Type,
  BookOpen,
} from "lucide-react";
import { useGetDocuments, useDeleteDocument } from "@/api/knowledge";
import { useWorkspace } from "@/contexts/workspace-context";
import { KnowledgeEditor } from "./knowledge-editor";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const TYPE_CONFIG = {
  markdown: { label: "Markdown", icon: FileText, color: "text-blue-400" },
  text: { label: "Text", icon: Type, color: "text-emerald-400" },
} as const;

export function KnowledgeList({ projectId }: { projectId?: string | null }) {
  const { currentWorkspace } = useWorkspace();
  const workspaceId = currentWorkspace?.id ?? "";
  const { documents, documentsLoading } = useGetDocuments(
    workspaceId,
    projectId,
  );
  const deleteDocument = useDeleteDocument(workspaceId);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [editingData, setEditingData] = useState<{
    title: string;
    content: string;
    contentType: "markdown" | "text";
  } | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);

  function handleEdit(doc: {
    id: string;
    title: string;
    content: string;
    contentType: string;
  }) {
    setEditingDocId(doc.id);
    setEditingData({
      title: doc.title,
      content: doc.content,
      contentType: doc.contentType as "markdown" | "text",
    });
    setEditorOpen(true);
  }

  function handleCreate() {
    setEditingDocId(null);
    setEditingData(null);
    setEditorOpen(true);
  }

  function handleEditorClose() {
    setEditorOpen(false);
    setEditingDocId(null);
    setEditingData(null);
  }

  function handleDeleteClick(docId: string) {
    setDeletingDocId(docId);
    setDeleteDialogOpen(true);
  }

  async function handleDeleteConfirm() {
    if (!deletingDocId) return;
    try {
      await deleteDocument.mutateAsync(deletingDocId);
      toast({ title: "Document deleted" });
    } catch {
      toast({ title: "Failed to delete document" });
    } finally {
      setDeleteDialogOpen(false);
      setDeletingDocId(null);
    }
  }

  if (documentsLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header + Actions */}
      <div className="flex items-center justify-between">
        <div />
        <Button size="sm" className="text-xs gap-1.5" onClick={handleCreate}>
          <Plus className="h-3 w-3" />
          Add Document
        </Button>
      </div>

      {/* Document list */}
      {documents.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border/50 py-12 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-muted-foreground/40" />
          <p className="mt-3 text-sm text-muted-foreground">
            No knowledge documents yet.
          </p>
          <p className="text-xs text-muted-foreground/60 mt-1">
            Knowledge documents provide context to agents during task execution.
          </p>
          <Button size="sm" className="text-xs mt-4" onClick={handleCreate}>
            Create Document
          </Button>
        </div>
      ) : (
        <div className="space-y-2 stagger-list">
          {documents.map((doc) => {
            const typeConfig =
              TYPE_CONFIG[doc.contentType as keyof typeof TYPE_CONFIG];
            const Icon = typeConfig?.icon ?? FileText;

            return (
              <div
                key={doc.id}
                className="flex items-center gap-3 rounded-lg border border-border/30 bg-card/50 px-4 py-3 transition-colors animate-fade-in"
              >
                {/* Type icon */}
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    typeConfig?.color ?? "text-muted-foreground",
                  )}
                />

                {/* Title + preview */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-medium truncate">{doc.title}</p>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] px-1.5 py-0 shrink-0",
                        typeConfig?.color ?? "text-muted-foreground",
                      )}
                    >
                      {typeConfig?.label ?? doc.contentType}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {doc.content.slice(0, 100)}
                    {doc.content.length > 100 ? "..." : ""}
                  </p>
                </div>

                {/* Token count */}
                <span className="text-[10px] text-muted-foreground/60 font-mono shrink-0">
                  ~{doc.tokenCount}t
                </span>

                {/* Edit */}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                  onClick={() => handleEdit(doc)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>

                {/* Delete */}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                  onClick={() => handleDeleteClick(doc.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {/* Knowledge editor sheet */}
      <KnowledgeEditor
        open={editorOpen}
        documentId={editingDocId}
        initialData={editingData ?? undefined}
        projectId={projectId}
        onClose={handleEditorClose}
      />

      {/* Delete confirmation dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Document</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this knowledge document? This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDeleteDialogOpen(false);
                setDeletingDocId(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteConfirm}
              disabled={deleteDocument.isPending}
            >
              {deleteDocument.isPending && (
                <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
              )}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
