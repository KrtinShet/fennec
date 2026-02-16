"use client";

import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { useCreateSkill, useUpdateSkill } from "@/api/skills";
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

interface SkillEditorProps {
  open: boolean;
  skillId?: string | null;
  initialData?: {
    name: string;
    slug: string;
    type: "instruction" | "rule" | "template";
    content: string;
  };
  projectId?: string | null;
  onClose: () => void;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function SkillEditor({
  open,
  skillId,
  initialData,
  projectId,
  onClose,
}: SkillEditorProps) {
  const { currentWorkspace } = useWorkspace();
  const workspaceId = currentWorkspace?.id ?? "";

  const createSkill = useCreateSkill(workspaceId);
  const updateSkill = useUpdateSkill(workspaceId);

  const [name, setName] = useState(initialData?.name ?? "");
  const [slug, setSlug] = useState(initialData?.slug ?? "");
  const [type, setType] = useState<"instruction" | "rule" | "template">(
    initialData?.type ?? "instruction",
  );
  const [content, setContent] = useState(initialData?.content ?? "");
  const [autoSlug, setAutoSlug] = useState(!skillId);

  const isEditing = !!skillId;
  const isPending = createSkill.isPending || updateSkill.isPending;

  /* eslint-disable react-hooks/set-state-in-effect -- resetting form when sheet opens */
  useEffect(() => {
    if (open) {
      setName(initialData?.name ?? "");
      setSlug(initialData?.slug ?? "");
      setType(initialData?.type ?? "instruction");
      setContent(initialData?.content ?? "");
      setAutoSlug(!skillId);
    }
  }, [open, initialData, skillId]);
  /* eslint-enable react-hooks/set-state-in-effect */

  function handleNameChange(value: string) {
    setName(value);
    if (autoSlug) {
      setSlug(slugify(value));
    }
  }

  function handleSlugChange(value: string) {
    setSlug(value);
    setAutoSlug(false);
  }

  async function handleSave() {
    if (!name.trim() || !slug.trim() || !content.trim()) {
      toast({ title: "Please fill in all required fields" });
      return;
    }

    try {
      if (isEditing && skillId) {
        await updateSkill.mutateAsync({
          skillId,
          updates: { name, slug, type, content },
        });
        toast({ title: "Skill updated" });
      } else {
        await createSkill.mutateAsync({
          name,
          slug,
          type,
          content,
          projectId: projectId ?? undefined,
        });
        toast({ title: "Skill created" });
      }
      onClose();
    } catch {
      toast({ title: `Failed to ${isEditing ? "update" : "create"} skill` });
    }
  }

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{isEditing ? "Edit Skill" : "New Skill"}</SheetTitle>
          <SheetDescription>
            {isEditing
              ? "Update the skill configuration and content."
              : "Create a new skill to guide agent behavior."}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 mt-6">
          {/* Name */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Name
            </label>
            <Input
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Code Style Guide"
              className="border-border/50 bg-card"
            />
          </div>

          {/* Slug */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Slug
            </label>
            <Input
              value={slug}
              onChange={(e) => handleSlugChange(e.target.value)}
              placeholder="e.g. code-style"
              className="border-border/50 bg-card font-mono text-xs"
            />
            <p className="text-[10px] text-muted-foreground">
              URL-safe identifier. Auto-generated from name.
            </p>
          </div>

          {/* Type */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Type
            </label>
            <Select
              value={type}
              onValueChange={(v) => setType(v as typeof type)}
            >
              <SelectTrigger className="border-border/50 bg-card w-full">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="instruction">Instruction</SelectItem>
                <SelectItem value="rule">Rule</SelectItem>
                <SelectItem value="template">Template</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[10px] text-muted-foreground">
              {type === "rule"
                ? "Rules are strict constraints agents must follow."
                : type === "instruction"
                  ? "Instructions are guidelines agents should follow."
                  : "Templates provide reusable starting points."}
            </p>
          </div>

          {/* Content */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Content
            </label>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write skill content in markdown..."
              rows={12}
              className="border-border/50 bg-card text-xs font-mono resize-none"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-2">
            <Button
              size="sm"
              className="text-xs"
              onClick={handleSave}
              disabled={
                isPending || !name.trim() || !slug.trim() || !content.trim()
              }
            >
              {isPending && <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />}
              {isEditing ? "Save Changes" : "Create Skill"}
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
