"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type Workspace } from "@/contexts/workspace-context";
import { useToast } from "@/components/ui/toast";
import { useUpdateWorkspace } from "@/api/workspace";

interface RenameWorkspaceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspace: Workspace | null;
}

export function RenameWorkspaceDialog({
  open,
  onOpenChange,
  workspace,
}: RenameWorkspaceDialogProps) {
  const [name, setName] = useState("");
  const updateMutation = useUpdateWorkspace();
  const { toast } = useToast();

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (workspace && open) {
      setName(workspace.name);
    }
  }, [workspace, open]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const nameError =
    name.length > 0 && (name.length < 3 || name.length > 50)
      ? "Name must be between 3 and 50 characters"
      : null;
  const canSubmit =
    name.length >= 3 &&
    name.length <= 50 &&
    !updateMutation.isPending &&
    name !== workspace?.name;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || !workspace) return;

    try {
      await updateMutation.mutateAsync({
        id: workspace.id,
        updates: { name },
      });
      toast({
        title: "Workspace renamed",
        description: `Renamed to "${name}".`,
      });
      onOpenChange(false);
    } catch {
      toast({ title: "Failed to rename workspace", variant: "destructive" });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename Workspace</DialogTitle>
          <DialogDescription>
            Change the name of &ldquo;{workspace?.name}&rdquo;.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="ws-rename" className="text-sm font-medium">
              Name
            </label>
            <Input
              id="ws-rename"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              maxLength={50}
            />
            {nameError && (
              <p className="text-xs text-destructive">{nameError}</p>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {updateMutation.isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
