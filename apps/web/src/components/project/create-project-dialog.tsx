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
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/contexts/workspace-context";
import { useProject } from "@/contexts/project-context";
import { useCreateProject } from "@/api/project";
import { useCreateRepository } from "@/api/repository";
import { useGitHubRepos, type GitHubRepoItem } from "@/api/github";
import { useLinkSocial } from "@/api/auth";
import { useToast } from "@/components/ui/toast";
import {
  GitBranch,
  FolderPlus,
  ArrowLeft,
  Lock,
  Globe,
  Github,
  Link,
  Loader2,
} from "lucide-react";

type Mode = null | "link" | "create";

interface CreateProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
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
  const [selectedRepo, setSelectedRepo] = useState<GitHubRepoItem | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const { currentWorkspace } = useWorkspace();
  const { refreshProjects, setCurrentProject } = useProject();
  const createProject = useCreateProject(currentWorkspace?.id ?? "");
  const createRepo = useCreateRepository();
  const { repos, reposLoading, githubNotConnected, tokenExpired } =
    useGitHubRepos();
  const linkSocial = useLinkSocial();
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
    setSelectedRepo(null);
    setManualMode(false);
  }

  function selectRepo(repo: GitHubRepoItem) {
    setSelectedRepo(repo);
    setRepoUrl(repo.htmlUrl);
    setName(repo.name);
    setLanguage(repo.language || "");
    setDescription(repo.description || "");
  }

  function goBackFromForm() {
    if (mode === "link" && (selectedRepo || manualMode)) {
      setSelectedRepo(null);
      setManualMode(false);
      setName("");
      setRepoUrl("");
      setDescription("");
      setLanguage("TypeScript");
    } else {
      resetForm();
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    setSubmitting(true);
    try {
      const created = await createProject.mutateAsync({ name });
      if (mode === "link" && repoUrl) {
        await createRepo.mutateAsync({
          projectId: created.id,
          url: repoUrl,
          name: selectedRepo?.name || name,
          defaultBranch: selectedRepo?.defaultBranch,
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

  const showRepoPicker = mode === "link" && !selectedRepo && !manualMode;
  const showForm =
    mode === "create" || (mode === "link" && (selectedRepo || manualMode));

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) resetForm();
        onOpenChange(v);
      }}
    >
      <DialogContent className="overflow-hidden p-0 sm:max-w-[28rem]">
        {/* Step 1: Mode Selection */}
        {mode === null && (
          <div className="p-6">
            <DialogHeader>
              <DialogTitle>Add Project</DialogTitle>
              <DialogDescription>
                Choose how you want to add a project.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-4 grid gap-3">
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
                    Connect an existing repository from GitHub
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
          </div>
        )}

        {/* Step 2a: GitHub Repo Picker (Command pattern) */}
        {showRepoPicker && (
          <>
            {githubNotConnected || tokenExpired ? (
              <div className="p-6">
                <div className="flex flex-col items-center gap-3 py-6 text-center">
                  <Github className="h-8 w-8 text-muted-foreground" />
                  <div className="space-y-1">
                    <p className="text-sm font-medium">
                      {tokenExpired
                        ? "GitHub session expired"
                        : "GitHub not connected"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Sign in with GitHub to browse your repositories.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      linkSocial.mutate({
                        provider: "github",
                        callbackURL: `${window.location.origin}${window.location.pathname}`,
                      })
                    }
                  >
                    <Github className="mr-2 h-4 w-4" />
                    Connect GitHub
                  </Button>
                </div>
                <div className="flex items-center justify-between border-t pt-3">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setMode(null)}
                    className="gap-1.5"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </Button>
                </div>
              </div>
            ) : (
              <Command shouldFilter={true}>
                <CommandInput placeholder="Search repositories..." />
                <CommandList>
                  {reposLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    </div>
                  ) : (
                    <>
                      <CommandEmpty>No repositories found.</CommandEmpty>
                      <CommandGroup>
                        {repos.map((repo) => (
                          <CommandItem
                            key={repo.fullName}
                            value={repo.fullName}
                            onSelect={() => selectRepo(repo)}
                            className="gap-3 py-2.5"
                          >
                            {repo.isPrivate ? (
                              <Lock className="text-muted-foreground/70" />
                            ) : (
                              <Globe className="text-muted-foreground/70" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm">
                                {repo.fullName}
                              </p>
                              {repo.description && (
                                <p className="truncate text-xs text-muted-foreground">
                                  {repo.description}
                                </p>
                              )}
                            </div>
                            {repo.language && (
                              <span className="shrink-0 text-xs text-muted-foreground">
                                {repo.language}
                              </span>
                            )}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </>
                  )}
                </CommandList>
                <div className="flex items-center justify-between border-t p-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setMode(null)}
                    className="gap-1.5"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setManualMode(true)}
                    className="gap-1.5 text-muted-foreground"
                  >
                    <Link className="h-3.5 w-3.5" />
                    Enter URL manually
                  </Button>
                </div>
              </Command>
            )}
          </>
        )}

        {/* Step 2b: Form */}
        {showForm && (
          <div className="p-6">
            <DialogHeader>
              <DialogTitle>
                {mode === "link" ? "Link Repository" : "Create Project"}
              </DialogTitle>
              <DialogDescription>
                {mode === "link" && selectedRepo
                  ? `Linking ${selectedRepo.fullName}`
                  : mode === "link"
                    ? "Connect a Git repository to this workspace."
                    : "Start a new project from scratch."}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {mode === "link" && manualMode && (
                <div className="space-y-2">
                  <label htmlFor="proj-repo" className="text-sm font-medium">
                    Repository URL <span className="text-destructive">*</span>
                  </label>
                  <Input
                    id="proj-repo"
                    placeholder="https://github.com/org/repo"
                    value={repoUrl}
                    onChange={(e) => {
                      setRepoUrl(e.target.value);
                      const parsed = parseRepoName(e.target.value);
                      if (parsed) setName(parsed);
                    }}
                    className="font-mono text-xs"
                    autoFocus
                  />
                </div>
              )}

              {mode === "link" && selectedRepo && (
                <div className="flex items-center gap-3 rounded-md border border-border/40 bg-muted/20 px-3 py-2">
                  <Github className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <p className="min-w-0 flex-1 truncate text-sm font-medium">
                    {selectedRepo.fullName}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 shrink-0 px-2 text-xs"
                    onClick={() => {
                      setSelectedRepo(null);
                      setName("");
                      setLanguage("TypeScript");
                      setDescription("");
                      setRepoUrl("");
                    }}
                  >
                    Change
                  </Button>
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
                  onClick={goBackFromForm}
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
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function parseRepoName(url: string): string {
  if (!url) return "";
  const cleaned = url.replace(/\/+$/, "").replace(/\.git$/, "");
  const segments = cleaned.split(/[/:]/);
  const last = segments[segments.length - 1];
  return last || "";
}
