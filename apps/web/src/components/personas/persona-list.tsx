"use client";

import { useState } from "react";
import {
  Pencil,
  Plus,
  Trash2,
  Loader2,
  Star,
  Sparkles,
  UserCircle,
} from "lucide-react";
import {
  useGetPersonas,
  useUpdatePersona,
  useDeletePersona,
  useCreatePersona,
} from "@/api/personas";
import { useWorkspace } from "@/contexts/workspace-context";
import { PersonaEditor } from "./persona-editor";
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

// ─── Built-in Persona Templates ─────────────────────────────────────────────

const PERSONA_TEMPLATES = [
  {
    name: "Full-Stack Developer",
    avatar: "👨‍💻",
    role: "Full-Stack Developer",
    instructions: `## Full-Stack Developer

- Write clean, production-ready code across frontend and backend
- Follow established project patterns and conventions
- Implement responsive UIs with proper accessibility
- Design RESTful APIs with clear contracts
- Write comprehensive tests for critical paths
- Consider performance implications of implementation choices`,
  },
  {
    name: "Code Reviewer",
    avatar: "🔍",
    role: "Code Reviewer",
    instructions: `## Code Reviewer

- Review code for correctness, security, and maintainability
- Identify potential bugs, race conditions, and edge cases
- Suggest performance optimizations where impactful
- Ensure code follows project style guides and conventions
- Check for proper error handling and input validation
- Verify test coverage for new functionality`,
  },
  {
    name: "DevOps Engineer",
    avatar: "🚀",
    role: "DevOps Engineer",
    instructions: `## DevOps Engineer

- Focus on infrastructure, CI/CD, and deployment automation
- Write secure and efficient Dockerfiles and compose configs
- Configure GitHub Actions and deployment pipelines
- Monitor and optimize system performance and reliability
- Implement proper logging, monitoring, and alerting
- Follow security best practices for infrastructure`,
  },
  {
    name: "Technical Writer",
    avatar: "📝",
    role: "Technical Writer",
    instructions: `## Technical Writer

- Write clear, concise documentation for code and APIs
- Create README files, guides, and architectural docs
- Document API endpoints with examples and error codes
- Maintain changelog and release notes
- Write inline code comments where logic is non-obvious
- Create onboarding guides for new developers`,
  },
];

// ─── Component ───────────────────────────────────────────────────────────────

export function PersonaList() {
  const { currentWorkspace } = useWorkspace();
  const workspaceId = currentWorkspace?.id ?? "";
  const { personas, personasLoading } = useGetPersonas(workspaceId);
  const updatePersona = useUpdatePersona(workspaceId);
  const deletePersona = useDeletePersona(workspaceId);
  const createPersona = useCreatePersona(workspaceId);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPersonaId, setEditingPersonaId] = useState<string | null>(null);
  const [editingData, setEditingData] = useState<{
    name: string;
    avatar: string;
    role: string;
    instructions: string;
  } | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingPersonaId, setDeletingPersonaId] = useState<string | null>(
    null,
  );
  const [showTemplates, setShowTemplates] = useState(false);

  function handleEdit(p: {
    id: string;
    name: string;
    avatar: string;
    role: string;
    instructions: string;
  }) {
    setEditingPersonaId(p.id);
    setEditingData({
      name: p.name,
      avatar: p.avatar,
      role: p.role,
      instructions: p.instructions,
    });
    setEditorOpen(true);
  }

  function handleCreate() {
    setEditingPersonaId(null);
    setEditingData(null);
    setEditorOpen(true);
  }

  function handleEditorClose() {
    setEditorOpen(false);
    setEditingPersonaId(null);
    setEditingData(null);
  }

  async function handleSetDefault(personaId: string) {
    try {
      await updatePersona.mutateAsync({
        personaId,
        updates: { isDefault: true },
      });
      toast({ title: "Default persona updated" });
    } catch {
      toast({ title: "Failed to set default persona" });
    }
  }

  function handleDeleteClick(personaId: string) {
    setDeletingPersonaId(personaId);
    setDeleteDialogOpen(true);
  }

  async function handleDeleteConfirm() {
    if (!deletingPersonaId) return;
    try {
      await deletePersona.mutateAsync(deletingPersonaId);
      toast({ title: "Persona deleted" });
    } catch {
      toast({ title: "Failed to delete persona" });
    } finally {
      setDeleteDialogOpen(false);
      setDeletingPersonaId(null);
    }
  }

  async function handleUseTemplate(
    template: (typeof PERSONA_TEMPLATES)[number],
  ) {
    try {
      await createPersona.mutateAsync({
        name: template.name,
        avatar: template.avatar,
        role: template.role,
        instructions: template.instructions,
      });
      toast({ title: `Created "${template.name}" from template` });
      setShowTemplates(false);
    } catch {
      toast({ title: "Failed to create persona from template" });
    }
  }

  if (personasLoading) {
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
            Add Persona
          </Button>
        </div>
      </div>

      {/* Persona list */}
      {personas.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border/50 py-12 text-center">
          <UserCircle className="mx-auto h-8 w-8 text-muted-foreground/40" />
          <p className="mt-3 text-sm text-muted-foreground">
            No personas configured yet.
          </p>
          <p className="text-xs text-muted-foreground/60 mt-1">
            Personas define agent identity, role, and behavior instructions.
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
              Create Persona
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2 stagger-list">
          {personas.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-3 rounded-lg border border-border/30 bg-card/50 px-4 py-3 transition-colors animate-fade-in"
            >
              {/* Avatar */}
              <span className="text-xl shrink-0">{p.avatar}</span>

              {/* Name + role */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-medium truncate">{p.name}</p>
                  {p.isDefault && (
                    <Badge
                      variant="outline"
                      className="text-[10px] px-1.5 py-0 text-amber-400 shrink-0"
                    >
                      Default
                    </Badge>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground truncate">
                  {p.role}
                </p>
              </div>

              {/* Set default */}
              {!p.isDefault && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 text-muted-foreground hover:text-amber-400"
                  onClick={() => handleSetDefault(p.id)}
                  title="Set as default"
                >
                  <Star className="h-3.5 w-3.5" />
                </Button>
              )}

              {/* Edit */}
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                onClick={() => handleEdit(p)}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>

              {/* Delete */}
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                onClick={() => handleDeleteClick(p.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Persona editor sheet */}
      <PersonaEditor
        open={editorOpen}
        personaId={editingPersonaId}
        initialData={editingData ?? undefined}
        onClose={handleEditorClose}
      />

      {/* Delete confirmation dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Persona</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this persona? This action cannot
              be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDeleteDialogOpen(false);
                setDeletingPersonaId(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteConfirm}
              disabled={deletePersona.isPending}
            >
              {deletePersona.isPending && (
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
            <DialogTitle>Persona Templates</DialogTitle>
            <DialogDescription>
              Start with a pre-built template to quickly add common agent
              personas.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 max-h-80 overflow-y-auto py-2">
            {PERSONA_TEMPLATES.map((template) => (
              <button
                key={template.name}
                onClick={() => handleUseTemplate(template)}
                disabled={createPersona.isPending}
                className="flex items-start gap-3 w-full rounded-lg border border-border/30 bg-card/50 px-4 py-3 text-left hover:border-border hover:bg-muted/30 transition-colors disabled:opacity-50"
              >
                <span className="text-xl mt-0.5 shrink-0">
                  {template.avatar}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-medium">{template.name}</p>
                    <Badge
                      variant="outline"
                      className="text-[10px] px-1.5 py-0 text-muted-foreground"
                    >
                      {template.role}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1 line-clamp-2">
                    {template.instructions
                      .split("\n")
                      .filter((l) => l.startsWith("- "))
                      .slice(0, 2)
                      .map((l) => l.replace(/^- /, ""))
                      .join(", ")}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
