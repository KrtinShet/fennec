"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useWorkspace, type Workspace } from "@/contexts/workspace-context";
import { useToast } from "@/components/ui/toast";

interface DeleteWorkspaceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspace: Workspace | null;
}

export function DeleteWorkspaceDialog({
  open,
  onOpenChange,
  workspace,
}: DeleteWorkspaceDialogProps) {
  const [submitting, setSubmitting] = useState(false);
  const { deleteWorkspace } = useWorkspace();
  const { toast } = useToast();

  async function handleDelete() {
    if (!workspace || submitting) return;

    setSubmitting(true);
    try {
      await deleteWorkspace(workspace.id);
      toast({
        title: "Workspace deleted",
        description: `"${workspace.name}" has been removed.`,
      });
      onOpenChange(false);
    } catch {
      toast({ title: "Failed to delete workspace", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete Workspace</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete &ldquo;{workspace?.name}&rdquo;?
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3">
          <p className="text-sm text-destructive">
            This action cannot be undone. All projects, tasks, and data
            associated with this workspace will be permanently deleted.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={submitting}
          >
            {submitting ? "Deleting..." : "Delete Workspace"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
