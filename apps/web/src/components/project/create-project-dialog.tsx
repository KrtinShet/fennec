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
import { useWorkspace } from "@/contexts/workspace-context";
import { useProject } from "@/contexts/project-context";
import { useCreateProject } from "@/api/project";
import { useCreateRepository } from "@/api/repository";
import { useToast } from "@/components/ui/toast";
import { GitBranch, FolderPlus, ArrowLeft } from "lucide-react";

type Mode = null | "link" | "create";

interface CreateProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function parseRepoName(url: string): string {
  if (!url) return "";
  const cleaned = url.replace(/\/+$/, "").replace(/\.git$/, "");
  const segments = cleaned.split(/[/:]/);
  const last = segments[segments.length - 1];
  return last || "";
}

export function CreateProjectDialog({
  open,
  onOpenChange,
}: CreateProjectDialogProps) {
  const [mode, setMode] = useState<Mode>(null);
  const [name, setName] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [language, setLanguage] = useState("TypeScript");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { currentWorkspace } = useWorkspace();
  const { refreshProjects, setCurrentProject } = useProject();
  const createProject = useCreateProject(currentWorkspace?.id ?? "");
  const createRepo = useCreateRepository();
  const { toast } = useToast();

  const nameError =
    name.length > 0 && (name.length < 2 || name.length > 50)
      ? "Name must be between 2 and 50 characters"
      : null;
  const canSubmit = name.length >= 2 && name.length <= 50 && !submitting;

  function resetForm() {
    setMode(null);
    setName("");
    setRepoUrl("");
    setLanguage("TypeScript");
    setDescription("");
  }

  function handleRepoUrlChange(value: string) {
    setRepoUrl(value);
    const parsed = parseRepoName(value);
    if (parsed) {
      setName(parsed);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    setSubmitting(true);
    try {
      const created = await createProject.mutateAsync({ name });
      if (mode === "link" && repoUrl) {
        const parsedName = parseRepoName(repoUrl);
        await createRepo.mutateAsync({
          projectId: created.id,
          url: repoUrl,
          name: parsedName || name,
          languages: language ? [language] : [],
        });
      }
      await refreshProjects();
      setCurrentProject(created);
      toast({
        title: "Project created",
        description: `"${name}" is ready to use.`,
      });
      resetForm();
      onOpenChange(false);
    } catch {
      toast({ title: "Failed to create project", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  const dialogTitle =
    mode === "link"
      ? "Link Repository"
      : mode === "create"
        ? "Create Project"
        : "Add Project";

  const dialogDescription =
    mode === "link"
      ? "Connect an existing Git repository to this workspace."
      : mode === "create"
        ? "Start a new project from scratch."
        : "Choose how you want to add a project.";

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) resetForm();
        onOpenChange(v);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{dialogTitle}</DialogTitle>
          <DialogDescription>{dialogDescription}</DialogDescription>
        </DialogHeader>

        {/* Step 1: Mode Selection */}
        {mode === null && (
          <div className="grid gap-3 py-2">
            <button
              type="button"
              onClick={() => setMode("link")}
              className="flex items-start gap-4 rounded-lg border border-border/40 bg-card/40 p-4 text-left transition-colors hover:bg-card/70 hover:border-border/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-muted/50">
                <GitBranch className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium leading-none">
                  Link Git Repository
                </p>
                <p className="text-xs text-muted-foreground">
                  Connect an existing repository from GitHub, GitLab, or
                  Bitbucket
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMode("create")}
              className="flex items-start gap-4 rounded-lg border border-border/40 bg-card/40 p-4 text-left transition-colors hover:bg-card/70 hover:border-border/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-muted/50">
                <FolderPlus className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium leading-none">
                  Create New Project
                </p>
                <p className="text-xs text-muted-foreground">
                  Start a new project from scratch
                </p>
              </div>
            </button>
          </div>
        )}

        {/* Step 2: Form */}
        {mode !== null && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "link" && (
              <div className="space-y-2">
                <label htmlFor="proj-repo" className="text-sm font-medium">
                  Repository URL <span className="text-destructive">*</span>
                </label>
                <Input
                  id="proj-repo"
                  placeholder="git@github.com:org/repo.git"
                  value={repoUrl}
                  onChange={(e) => handleRepoUrlChange(e.target.value)}
                  className="font-mono text-xs"
                  autoFocus
                />
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="proj-name" className="text-sm font-medium">
                Name <span className="text-destructive">*</span>
              </label>
              <Input
                id="proj-name"
                placeholder="my-project"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus={mode === "create"}
                maxLength={50}
              />
              {nameError && (
                <p className="text-xs text-destructive">{nameError}</p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="proj-lang" className="text-sm font-medium">
                Primary Language
              </label>
              <Input
                id="proj-lang"
                placeholder="TypeScript"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="proj-desc" className="text-sm font-medium">
                Description
              </label>
              <Textarea
                id="proj-desc"
                placeholder="What is this project about?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </div>

            <DialogFooter className="flex-row gap-2 sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMode(null);
                  setName("");
                  setRepoUrl("");
                  setDescription("");
                  setLanguage("TypeScript");
                }}
                className="mr-auto gap-1.5"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              <div className="flex gap-2">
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
                <Button
                  type="submit"
                  disabled={!canSubmit || (mode === "link" && !repoUrl)}
                >
                  {submitting
                    ? mode === "link"
                      ? "Linking..."
                      : "Creating..."
                    : mode === "link"
                      ? "Link Repository"
                      : "Create Project"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
