"use client";

import { useState, useMemo, type FormEvent } from "react";
import {
  FolderKanban,
  GitBranch,
  Search,
  Plus,
  ExternalLink,
  Clock,
  CircleDot,
} from "lucide-react";
import { useWorkspace } from "@/contexts/workspace-context";
import { useGetRepositories, useCreateRepository } from "@/api/repository";
import { useGetProjects } from "@/api/project";
import type { ExtendedRepository } from "@/types/repository";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

// ─── Constants ───────────────────────────────────────────────────────────────

const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  Rust: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  CSS: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  HTML: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  SQL: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  TOML: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
};

const STATUS_CONFIG = {
  active: {
    label: "Active",
    dot: "bg-emerald-400",
    ring: "ring-emerald-400/20",
  },
  inactive: {
    label: "Inactive",
    dot: "bg-zinc-400",
    ring: "ring-zinc-400/20",
  },
} as const;

type FilterStatus = "all" | "active" | "inactive";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function parseRepoName(url: string): string {
  if (!url) return "";
  const cleaned = url.replace(/\/+$/, "").replace(/\.git$/, "");
  const segments = cleaned.split(/[/:]/);
  return segments[segments.length - 1] || "";
}

// ─── Loading Skeleton ────────────────────────────────────────────────────────

function ReposSkeleton() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-9 rounded-lg" />
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
        <Skeleton className="h-9 w-32 rounded-lg" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {Array.from({ length: 2 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-5 space-y-3">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-3 w-28" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Skeleton className="h-9 w-full rounded-lg" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-5 space-y-4">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3 w-full" />
              <div className="flex gap-2">
                <Skeleton className="h-5 w-16 rounded-md" />
                <Skeleton className="h-5 w-12 rounded-md" />
              </div>
              <Skeleton className="h-3 w-48" />
              <Skeleton className="h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ─── Stat Card ───────────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  iconBg,
}: {
  label: string;
  value: string;
  subtext?: string;
  icon: typeof FolderKanban;
  iconBg: string;
}) {
  return (
    <Card className="group hover:border-border transition-colors duration-200">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              {label}
            </p>
            <p className="text-2xl font-bold tracking-tight tabular-nums">
              {value}
            </p>
            {subtext && (
              <p className="text-[11px] text-muted-foreground">{subtext}</p>
            )}
          </div>
          <div
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-lg",
              iconBg,
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Repo Card ──────────────────────────────────────────────────────────────

function RepoCardItem({ repo }: { repo: ExtendedRepository }) {
  const statusCfg = STATUS_CONFIG[repo.status];

  return (
    <Card className="group hover:border-border transition-colors duration-200">
      <CardContent className="p-5 space-y-4">
        {/* Header: Name + Status */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold truncate">{repo.name}</h3>
              <div className={cn("flex items-center gap-1.5 shrink-0")}>
                <div
                  className={cn(
                    "h-2 w-2 rounded-full ring-2",
                    statusCfg.dot,
                    statusCfg.ring,
                  )}
                />
                <span className="text-[10px] text-muted-foreground font-medium">
                  {statusCfg.label}
                </span>
              </div>
            </div>
            {repo.label && (
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {repo.label}
              </p>
            )}
          </div>
          {/* Project badge */}
          <span className="inline-flex items-center rounded-md border border-border/50 bg-muted/30 px-2 py-0.5 text-[10px] font-medium text-muted-foreground shrink-0">
            <FolderKanban className="h-2.5 w-2.5 mr-1" />
            {repo.project_name}
          </span>
        </div>

        {/* URL + Branch */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-mono truncate">
            <ExternalLink className="h-3 w-3 shrink-0" />
            <span className="truncate">{repo.url}</span>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <GitBranch className="h-3 w-3" />
            <span className="font-mono font-medium">{repo.default_branch}</span>
          </div>
        </div>

        {/* Last commit */}
        {repo.last_commit && (
          <p className="text-[11px] text-muted-foreground/80 truncate italic">
            &ldquo;{repo.last_commit}&rdquo;
          </p>
        )}
        {repo.last_commit_at && (
          <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Clock className="h-3 w-3" />
            <span>{formatRelativeTime(repo.last_commit_at)}</span>
          </div>
        )}

        {/* Language badges */}
        <div className="flex flex-wrap gap-1.5">
          {(repo.languages ?? []).map((lang) => (
            <span
              key={lang}
              className={cn(
                "inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold",
                LANGUAGE_COLORS[lang] ??
                  "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
              )}
            >
              {lang}
            </span>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Add Repo Dialog ─────────────────────────────────────────────────────────

function AddRepoDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { currentWorkspace } = useWorkspace();
  const { projects } = useGetProjects(currentWorkspace?.id ?? "");
  const createRepo = useCreateRepository();
  const [projectId, setProjectId] = useState("");
  const [name, setName] = useState("");
  const [gitUrl, setGitUrl] = useState("");
  const [branch, setBranch] = useState("main");

  function handleUrlChange(value: string) {
    setGitUrl(value);
    const parsed = parseRepoName(value);
    if (parsed) setName(parsed);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!projectId || !gitUrl || !name) return;

    try {
      await createRepo.mutateAsync({
        projectId,
        url: gitUrl,
        name,
        defaultBranch: branch,
      });
      onOpenChange(false);
      setProjectId("");
      setName("");
      setGitUrl("");
      setBranch("main");
    } catch {
      // error handled by mutation
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">Add Repo</DialogTitle>
          <DialogDescription className="text-xs">
            Link a new repository to a project.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Project <span className="text-destructive">*</span>
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              required
            >
              <option value="">Select a project...</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Git URL <span className="text-destructive">*</span>
            </label>
            <Input
              value={gitUrl}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder="git@github.com:org/repo.git"
              className="text-xs font-mono"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Repo Name
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="repo-name"
              className="text-xs"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Branch
            </label>
            <Input
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="main"
              className="text-xs font-mono"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={createRepo.isPending}>
              {createRepo.isPending ? "Adding..." : "Add Repo"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function ReposPage() {
  const { currentWorkspace } = useWorkspace();
  const workspaceId = currentWorkspace?.id ?? "";
  const { repositories, repositoriesLoading: loading } =
    useGetRepositories(workspaceId);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<FilterStatus>("all");
  const [addDialogOpen, setAddDialogOpen] = useState(false);

  // Compute stats
  const stats = useMemo(() => {
    const totalRepos = repositories.length;
    const activeCount = repositories.filter(
      (r) => r.status === "active",
    ).length;
    const uniqueProjects = new Set(repositories.map((r) => r.project_id)).size;
    return { totalRepos, activeCount, uniqueProjects };
  }, [repositories]);

  // Filtered repos
  const filtered = useMemo(() => {
    let result = repositories;
    if (statusFilter !== "all") {
      result = result.filter((r) => r.status === statusFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.url.toLowerCase().includes(q) ||
          r.project_name.toLowerCase().includes(q) ||
          (r.languages ?? []).some((l) => l.toLowerCase().includes(q)),
      );
    }
    return result;
  }, [repositories, search, statusFilter]);

  // ── No workspace ────────────────────────────────────────────────────────

  if (!currentWorkspace) {
    return (
      <div className="flex items-center justify-center h-full animate-fade-in">
        <div className="text-center space-y-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/30 ring-4 ring-muted/10 mx-auto">
            <FolderKanban className="h-6 w-6 text-muted-foreground/30" />
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              Select a workspace
            </p>
            <p className="text-xs text-muted-foreground/60 mt-0.5">
              to view repos
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── Loading ─────────────────────────────────────────────────────────────

  if (loading) {
    return <ReposSkeleton />;
  }

  // ── Empty state ─────────────────────────────────────────────────────────

  if (repositories.length === 0) {
    return (
      <div className="flex-1 overflow-y-auto">
        <div className="flex flex-col items-center justify-center h-full gap-3 text-center animate-fade-in">
          <div className="rounded-full bg-muted p-4 mb-2">
            <FolderKanban className="h-8 w-8 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-muted-foreground">
            No repos linked yet
          </p>
          <p className="text-xs text-muted-foreground/60 max-w-xs">
            Add a repository to start running AI agents on your codebase.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAddDialogOpen(true)}
          >
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            Add your first repo
          </Button>
          <AddRepoDialog open={addDialogOpen} onOpenChange={setAddDialogOpen} />
        </div>
      </div>
    );
  }

  // ── Loaded ──────────────────────────────────────────────────────────────

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 space-y-6 animate-fade-in">
        {/* ── Header ──────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-foreground">Repos</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Linked repositories and their configurations
            </p>
          </div>
          <Button size="sm" onClick={() => setAddDialogOpen(true)}>
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            Add Repo
          </Button>
        </div>

        {/* ── Stats Grid ──────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <StatCard
            label="Total Repos"
            value={String(stats.totalRepos)}
            subtext={`${stats.activeCount} active`}
            icon={GitBranch}
            iconBg="bg-blue-500/10 text-blue-400"
          />
          <StatCard
            label="Total Projects"
            value={String(stats.uniqueProjects)}
            subtext="with linked repos"
            icon={FolderKanban}
            iconBg="bg-emerald-500/10 text-emerald-400"
          />
        </div>

        {/* ── Search + Filter ─────────────────────────────────────────── */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search repos..."
              className="pl-9 text-xs h-9"
            />
          </div>
          <div className="flex gap-1 rounded-lg border border-border/50 p-1 bg-background">
            {(["all", "active", "inactive"] as FilterStatus[]).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={cn(
                  "px-2.5 py-1 text-[11px] font-medium rounded-lg transition-all capitalize",
                  statusFilter === s
                    ? "bg-zinc-700 text-zinc-100 shadow-sm"
                    : "hover:bg-muted text-muted-foreground",
                )}
              >
                {s === "all" ? "All" : STATUS_CONFIG[s].label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Repo Cards Grid ──────────────────────────────────────── */}
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-2 text-center">
            <CircleDot className="h-6 w-6 text-muted-foreground/30 mb-1" />
            <p className="text-sm text-muted-foreground">
              No repos match your filters
            </p>
            <button
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
              }}
              className="text-xs text-primary hover:underline"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((repo, index) => (
              <div
                key={repo.id}
                className="animate-fade-in"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <RepoCardItem repo={repo} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Add Repo Dialog ──────────────────────────────────────── */}
      <AddRepoDialog open={addDialogOpen} onOpenChange={setAddDialogOpen} />
    </div>
  );
}
