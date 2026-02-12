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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  useWorkspace,
  ACCENT_COLORS,
  WORKSPACE_TYPES,
  type WorkspaceType,
} from "@/contexts/workspace-context";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

interface CreateWorkspaceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateWorkspaceDialog({
  open,
  onOpenChange,
}: CreateWorkspaceDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<WorkspaceType>("product");
  const [accent, setAccent] = useState<string>(ACCENT_COLORS[0].value);
  const [submitting, setSubmitting] = useState(false);
  const { createWorkspace } = useWorkspace();
  const { toast } = useToast();

  const nameError =
    name.length > 0 && (name.length < 3 || name.length > 50)
      ? "Name must be between 3 and 50 characters"
      : null;
  const canSubmit = name.length >= 3 && name.length <= 50 && !submitting;

  function resetForm() {
    setName("");
    setDescription("");
    setType("product");
    setAccent(ACCENT_COLORS[0].value);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    setSubmitting(true);
    try {
      await createWorkspace(name, description || undefined, type, accent);
      toast({
        title: "Workspace created",
        description: `"${name}" is ready to use.`,
      });
      resetForm();
      onOpenChange(false);
    } catch {
      toast({ title: "Failed to create workspace", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) resetForm();
        onOpenChange(v);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Workspace</DialogTitle>
          <DialogDescription>
            Add a new workspace to organize your projects.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name */}
          <div className="space-y-2">
            <label htmlFor="ws-name" className="text-sm font-medium">
              Name <span className="text-destructive">*</span>
            </label>
            <Input
              id="ws-name"
              placeholder="My Workspace"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              maxLength={50}
            />
            {nameError && (
              <p className="text-xs text-destructive">{nameError}</p>
            )}
          </div>

          {/* Description */}
          <div className="space-y-2">
            <label htmlFor="ws-desc" className="text-sm font-medium">
              Description
            </label>
            <Textarea
              id="ws-desc"
              placeholder="What is this workspace for?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </div>

          {/* Type selector */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Type</label>
            <div className="flex gap-2">
              {WORKSPACE_TYPES.map((wt) => (
                <button
                  key={wt.value}
                  type="button"
                  onClick={() => setType(wt.value)}
                  className={cn(
                    "flex-1 rounded-md border px-3 py-2 text-[13px] font-medium transition-colors",
                    type === wt.value
                      ? "border-ring bg-accent text-accent-foreground"
                      : "border-border text-muted-foreground hover:bg-accent/50",
                  )}
                >
                  {wt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Accent color picker */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Accent Color</label>
            <div className="flex gap-3">
              {ACCENT_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setAccent(c.value)}
                  className={cn(
                    "relative flex h-8 w-8 items-center justify-center rounded-full transition-transform hover:scale-110",
                    accent === c.value &&
                      "ring-2 ring-ring ring-offset-2 ring-offset-background",
                  )}
                  style={{ backgroundColor: c.value }}
                  title={c.label}
                >
                  {accent === c.value && (
                    <Check className="h-3.5 w-3.5 text-white" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                resetForm();
                onOpenChange(false);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {submitting ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
