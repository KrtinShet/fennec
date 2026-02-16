"use client";

import { useState } from "react";
import {
  GripVertical,
  Pencil,
  Plus,
  Trash2,
  Loader2,
  BookOpen,
  Shield,
  FileText,
  Sparkles,
} from "lucide-react";
import {
  useGetSkills,
  useUpdateSkill,
  useDeleteSkill,
  useCreateSkill,
} from "@/api/skills";
import { useWorkspace } from "@/contexts/workspace-context";
import { SkillEditor } from "./skill-editor";
import { SKILL_TEMPLATES } from "./skill-templates";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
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
  rule: { label: "Rule", icon: Shield, color: "text-red-400" },
  instruction: { label: "Instruction", icon: BookOpen, color: "text-blue-400" },
  template: { label: "Template", icon: FileText, color: "text-purple-400" },
} as const;

type FilterType = "all" | "rule" | "instruction" | "template";

export function SkillList({ projectId }: { projectId?: string | null }) {
  const { currentWorkspace } = useWorkspace();
  const workspaceId = currentWorkspace?.id ?? "";
  const { skills, skillsLoading } = useGetSkills(workspaceId, projectId);
  const updateSkill = useUpdateSkill(workspaceId);
  const deleteSkill = useDeleteSkill(workspaceId);
  const createSkill = useCreateSkill(workspaceId);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);
  const [editingData, setEditingData] = useState<{
    name: string;
    slug: string;
    type: "instruction" | "rule" | "template";
    content: string;
  } | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingSkillId, setDeletingSkillId] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterType>("all");
  const [showTemplates, setShowTemplates] = useState(false);

  const filteredSkills =
    filter === "all" ? skills : skills.filter((s) => s.type === filter);

  function handleEdit(skill: {
    id: string;
    name: string;
    slug: string;
    type: string;
    content: string;
  }) {
    setEditingSkillId(skill.id);
    setEditingData({
      name: skill.name,
      slug: skill.slug,
      type: skill.type as "instruction" | "rule" | "template",
      content: skill.content,
    });
    setEditorOpen(true);
  }

  function handleCreate() {
    setEditingSkillId(null);
    setEditingData(null);
    setEditorOpen(true);
  }

  function handleEditorClose() {
    setEditorOpen(false);
    setEditingSkillId(null);
    setEditingData(null);
  }

  async function handleToggleActive(skillId: string, isActive: boolean) {
    try {
      await updateSkill.mutateAsync({
        skillId,
        updates: { isActive },
      });
    } catch {
      toast({ title: "Failed to update skill" });
    }
  }

  function handleDeleteClick(skillId: string) {
    setDeletingSkillId(skillId);
    setDeleteDialogOpen(true);
  }

  async function handleDeleteConfirm() {
    if (!deletingSkillId) return;
    try {
      await deleteSkill.mutateAsync(deletingSkillId);
      toast({ title: "Skill deleted" });
    } catch {
      toast({ title: "Failed to delete skill" });
    } finally {
      setDeleteDialogOpen(false);
      setDeletingSkillId(null);
    }
  }

  async function handleUseTemplate(template: (typeof SKILL_TEMPLATES)[number]) {
    try {
      await createSkill.mutateAsync({
        name: template.name,
        slug: template.slug,
        type: template.type,
        content: template.content,
        projectId: projectId ?? undefined,
      });
      toast({ title: `Created "${template.name}" from template` });
      setShowTemplates(false);
    } catch {
      toast({ title: "Failed to create skill from template" });
    }
  }

  if (skillsLoading) {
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
        <div className="flex items-center gap-2">
          {(
            [
              { value: "all", label: "All" },
              { value: "rule", label: "Rules" },
              { value: "instruction", label: "Instructions" },
              { value: "template", label: "Templates" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.value}
              onClick={() => setFilter(tab.value)}
              className={cn(
                "px-3 py-1.5 rounded-md text-xs font-medium transition-colors",
                filter === tab.value
                  ? "bg-secondary text-secondary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="text-xs gap-1.5"
            onClick={() => setShowTemplates(true)}
          >
            <Sparkles className="h-3 w-3" />
            Templates
          </Button>
          <Button size="sm" className="text-xs gap-1.5" onClick={handleCreate}>
            <Plus className="h-3 w-3" />
            Add Skill
          </Button>
        </div>
      </div>

      {/* Skill list */}
      {filteredSkills.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border/50 py-12 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-muted-foreground/40" />
          <p className="mt-3 text-sm text-muted-foreground">
            {filter === "all"
              ? "No skills configured yet."
              : `No ${filter} skills found.`}
          </p>
          <p className="text-xs text-muted-foreground/60 mt-1">
            Skills guide agent behavior with rules, instructions, and templates.
          </p>
          <div className="flex items-center justify-center gap-2 mt-4">
            <Button
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={() => setShowTemplates(true)}
            >
              Browse Templates
            </Button>
            <Button size="sm" className="text-xs" onClick={handleCreate}>
              Create Skill
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2 stagger-list">
          {filteredSkills.map((skill) => {
            const typeConfig =
              TYPE_CONFIG[skill.type as keyof typeof TYPE_CONFIG];
            const Icon = typeConfig?.icon ?? BookOpen;

            return (
              <div
                key={skill.id}
                className={cn(
                  "flex items-center gap-3 rounded-lg border border-border/30 bg-card/50 px-4 py-3 transition-colors animate-fade-in",
                  !skill.isActive && "opacity-50",
                )}
              >
                {/* Drag handle */}
                <GripVertical className="h-4 w-4 text-muted-foreground/40 shrink-0 cursor-grab" />

                {/* Type icon */}
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    typeConfig?.color ?? "text-muted-foreground",
                  )}
                />

                {/* Name + meta */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-medium truncate">{skill.name}</p>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] px-1.5 py-0 shrink-0",
                        typeConfig?.color ?? "text-muted-foreground",
                      )}
                    >
                      {typeConfig?.label ?? skill.type}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground font-mono truncate">
                    {skill.slug}
                  </p>
                </div>

                {/* Active toggle */}
                <Switch
                  checked={skill.isActive}
                  onCheckedChange={(v) => handleToggleActive(skill.id, v)}
                  className="shrink-0"
                />

                {/* Edit */}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                  onClick={() => handleEdit(skill)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>

                {/* Delete */}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                  onClick={() => handleDeleteClick(skill.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {/* Skill editor sheet */}
      <SkillEditor
        open={editorOpen}
        skillId={editingSkillId}
        initialData={editingData ?? undefined}
        projectId={projectId}
        onClose={handleEditorClose}
      />

      {/* Delete confirmation dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Skill</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this skill? This action cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDeleteDialogOpen(false);
                setDeletingSkillId(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteConfirm}
              disabled={deleteSkill.isPending}
            >
              {deleteSkill.isPending && (
                <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
              )}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Templates dialog */}
      <Dialog open={showTemplates} onOpenChange={setShowTemplates}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Skill Templates</DialogTitle>
            <DialogDescription>
              Start with a pre-built template to quickly add common skills.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 max-h-80 overflow-y-auto py-2">
            {SKILL_TEMPLATES.map((template) => {
              const typeConfig =
                TYPE_CONFIG[template.type as keyof typeof TYPE_CONFIG];
              const Icon = typeConfig?.icon ?? BookOpen;

              return (
                <button
                  key={template.slug}
                  onClick={() => handleUseTemplate(template)}
                  disabled={createSkill.isPending}
                  className="flex items-start gap-3 w-full rounded-lg border border-border/30 bg-card/50 px-4 py-3 text-left hover:border-border hover:bg-muted/30 transition-colors disabled:opacity-50"
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 mt-0.5 shrink-0",
                      typeConfig?.color ?? "text-muted-foreground",
                    )}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-medium">{template.name}</p>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[10px] px-1.5 py-0",
                          typeConfig?.color ?? "text-muted-foreground",
                        )}
                      >
                        {typeConfig?.label ?? template.type}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1 line-clamp-2">
                      {template.content
                        .split("\n")
                        .slice(2, 4)
                        .join(", ")
                        .replace(/^- /gm, "")}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
