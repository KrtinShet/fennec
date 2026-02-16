"use client";

import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { useCreateDocument, useUpdateDocument } from "@/api/knowledge";
import { useWorkspace } from "@/contexts/workspace-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";

interface KnowledgeEditorProps {
  open: boolean;
  documentId?: string | null;
  initialData?: {
    title: string;
    content: string;
    contentType: "markdown" | "text";
  };
  projectId?: string | null;
  onClose: () => void;
}

export function KnowledgeEditor({
  open,
  documentId,
  initialData,
  projectId,
  onClose,
}: KnowledgeEditorProps) {
  const { currentWorkspace } = useWorkspace();
  const workspaceId = currentWorkspace?.id ?? "";

  const createDocument = useCreateDocument(workspaceId);
  const updateDocument = useUpdateDocument(workspaceId);

  const [title, setTitle] = useState(initialData?.title ?? "");
  const [content, setContent] = useState(initialData?.content ?? "");
  const [contentType, setContentType] = useState<"markdown" | "text">(
    initialData?.contentType ?? "markdown",
  );

  const isEditing = !!documentId;
  const isPending = createDocument.isPending || updateDocument.isPending;

  /* eslint-disable react-hooks/set-state-in-effect -- resetting form when sheet opens */
  useEffect(() => {
    if (open) {
      setTitle(initialData?.title ?? "");
      setContent(initialData?.content ?? "");
      setContentType(initialData?.contentType ?? "markdown");
    }
  }, [open, initialData]);
  /* eslint-enable react-hooks/set-state-in-effect */

  async function handleSave() {
    if (!title.trim() || !content.trim()) {
      toast({ title: "Please fill in all required fields" });
      return;
    }

    try {
      if (isEditing && documentId) {
        await updateDocument.mutateAsync({
          documentId,
          updates: { title, content, contentType },
        });
        toast({ title: "Document updated" });
      } else {
        await createDocument.mutateAsync({
          title,
          content,
          contentType,
          projectId: projectId ?? undefined,
        });
        toast({ title: "Document created" });
      }
      onClose();
    } catch {
      toast({
        title: `Failed to ${isEditing ? "update" : "create"} document`,
      });
    }
  }

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>
            {isEditing ? "Edit Document" : "New Document"}
          </SheetTitle>
          <SheetDescription>
            {isEditing
              ? "Update the knowledge document content."
              : "Add a new knowledge document for agents to reference."}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 mt-6">
          {/* Title */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Title
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. API Architecture Guide"
              className="border-border/50 bg-card"
            />
          </div>

          {/* Content Type */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Content Type
            </label>
            <Select
              value={contentType}
              onValueChange={(v) => setContentType(v as typeof contentType)}
            >
              <SelectTrigger className="border-border/50 bg-card w-full">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="markdown">Markdown</SelectItem>
                <SelectItem value="text">Plain Text</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Content */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Content
            </label>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write document content..."
              rows={14}
              className="border-border/50 bg-card text-xs font-mono resize-none"
            />
            <p className="text-[10px] text-muted-foreground">
              ~{Math.ceil(content.length / 4)} tokens
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-2">
            <Button
              size="sm"
              className="text-xs"
              onClick={handleSave}
              disabled={isPending || !title.trim() || !content.trim()}
            >
              {isPending && <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />}
              {isEditing ? "Save Changes" : "Create Document"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={onClose}
              disabled={isPending}
            >
              Cancel
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
