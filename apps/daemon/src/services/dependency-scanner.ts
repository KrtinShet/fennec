/**
 * DependencyScanner — auto-detect cross-project dependencies.
 *
 * Periodically scans all registered projects to discover inter-project
 * dependencies via:
 *   1. package.json workspace protocol references (`workspace:*`)
 *   2. Import analysis — cross-project import patterns (e.g. `@fennec/core`)
 *
 * Discovered dependencies are persisted to the DependencyStore and an event
 * is emitted so downstream services (ImpactGraph, etc.) stay up to date.
 */

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { readdir, stat } from "node:fs/promises";
import type { EventBus } from "@fennec/core";
import type { Logger } from "../logger.js";
import type { DependencyStore } from "../stores/dependency-store.js";

// ── Types ──────────────────────────────────────────────

export interface ProjectInfo {
  id: string;
  name: string;
  repoPath: string;
}

export interface DependencyScannerDeps {
  projectStore: { list(): Promise<ProjectInfo[]> };
  dependencyStore: DependencyStore;
  eventBus: EventBus;
  log: Logger;
}

export interface DiscoveredDependency {
  fromProjectId: string;
  toProjectId: string;
  dependencyType: "workspace" | "npm";
  source: string; // e.g. "package.json" or "import"
}

export interface ProjectScanResult {
  projectId: string;
  discovered: DiscoveredDependency[];
  created: number;
  skippedDuplicate: number;
}

export interface ScanResult {
  projectsScanned: number;
  totalDiscovered: number;
  totalCreated: number;
  perProject: ProjectScanResult[];
}

// ── Helpers ────────────────────────────────────────────

async function readJsonSafe(filePath: string): Promise<Record<string, unknown> | null> {
  try {
    const raw = await readFile(filePath, "utf-8");
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Parse package.json and find `workspace:*` dependencies.
 * Returns an array of package names that use the workspace protocol.
 */
export function extractWorkspaceDeps(pkg: Record<string, unknown>): string[] {
  const results: string[] = [];
  const sections = ["dependencies", "devDependencies", "peerDependencies"];

  for (const section of sections) {
    const deps = pkg[section] as Record<string, string> | undefined;
    if (!deps || typeof deps !== "object") continue;

    for (const [name, version] of Object.entries(deps)) {
      if (typeof version === "string" && version.startsWith("workspace:")) {
        results.push(name);
      }
    }
  }

  return results;
}

/**
 * Scan source files for cross-project import patterns.
 * Looks for imports matching known project package names.
 */
export async function findCrossProjectImports(
  repoPath: string,
  knownPackageNames: string[],
): Promise<string[]> {
  if (knownPackageNames.length === 0) return [];

  const foundImports = new Set<string>();

  async function scanDir(dirPath: string, depth: number): Promise<void> {
    if (depth > 5) return; // limit depth
    try {
      const entries = await readdir(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
        const fullPath = join(dirPath, entry.name);
        if (entry.isDirectory()) {
          await scanDir(fullPath, depth + 1);
        } else if (/\.(ts|tsx|js|jsx|mts|mjs)$/.test(entry.name)) {
          try {
            const content = await readFile(fullPath, "utf-8");
            for (const pkgName of knownPackageNames) {
              // Match import/require patterns
              const importRegex = new RegExp(
                `(?:from\\s+['"]${escapeRegex(pkgName)}(?:/[^'"]*)?['"])|(?:require\\s*\\(\\s*['"]${escapeRegex(pkgName)}(?:/[^'"]*)?['"]\\s*\\))`,
              );
              if (importRegex.test(content)) {
                foundImports.add(pkgName);
              }
            }
          } catch {
            // skip unreadable files
          }
        }
      }
    } catch {
      // skip unreadable directories
    }
  }

  const srcPath = join(repoPath, "src");
  try {
    const srcStat = await stat(srcPath);
    if (srcStat.isDirectory()) {
      await scanDir(srcPath, 0);
    }
  } catch {
    // no src directory, scan root
    await scanDir(repoPath, 0);
  }

  return Array.from(foundImports);
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ── Scanner factory ────────────────────────────────────

export function createDependencyScanner(deps: DependencyScannerDeps) {
  const { projectStore, dependencyStore, eventBus, log } = deps;

  /**
   * Build a map from package name -> project ID by reading each
   * project's package.json.
   */
  async function buildPackageNameMap(
    projects: ProjectInfo[],
  ): Promise<Map<string, string>> {
    const nameToId = new Map<string, string>();

    for (const project of projects) {
      const pkg = await readJsonSafe(join(project.repoPath, "package.json"));
      if (pkg && typeof pkg["name"] === "string") {
        nameToId.set(pkg["name"] as string, project.id);
      }
    }

    return nameToId;
  }

  /**
   * Scan a single project for dependencies on other known projects.
   */
  async function scanProject(projectId: string): Promise<ProjectScanResult> {
    const projects = await projectStore.list();
    const project = projects.find((p) => p.id === projectId);

    if (!project) {
      return { projectId, discovered: [], created: 0, skippedDuplicate: 0 };
    }

    const nameToId = await buildPackageNameMap(projects);
    const discovered: DiscoveredDependency[] = [];

    // 1. Workspace deps from package.json
    const pkg = await readJsonSafe(join(project.repoPath, "package.json"));
    if (pkg) {
      const workspaceDeps = extractWorkspaceDeps(pkg);
      for (const depName of workspaceDeps) {
        const targetId = nameToId.get(depName);
        if (targetId && targetId !== projectId) {
          discovered.push({
            fromProjectId: projectId,
            toProjectId: targetId,
            dependencyType: "workspace",
            source: "package.json",
          });
        }
      }
    }

    // 2. Import analysis
    const knownNames = Array.from(nameToId.keys()).filter(
      (name) => nameToId.get(name) !== projectId,
    );
    const importedNames = await findCrossProjectImports(project.repoPath, knownNames);
    for (const name of importedNames) {
      const targetId = nameToId.get(name);
      if (targetId && !discovered.some((d) => d.toProjectId === targetId)) {
        discovered.push({
          fromProjectId: projectId,
          toProjectId: targetId,
          dependencyType: "npm",
          source: "import",
        });
      }
    }

    // Persist new dependencies
    const existing = await dependencyStore.list(projectId);
    let created = 0;
    let skippedDuplicate = 0;

    for (const dep of discovered) {
      const alreadyExists = existing.some(
        (e) =>
          e.dependsOnProjectId === dep.toProjectId &&
          e.dependencyType === dep.dependencyType,
      );
      if (alreadyExists) {
        skippedDuplicate++;
        continue;
      }
      await dependencyStore.create({
        projectId: dep.fromProjectId,
        dependsOnProjectId: dep.toProjectId,
        dependencyType: dep.dependencyType,
      });
      created++;
    }

    log.info(
      { projectId, discovered: discovered.length, created, skippedDuplicate },
      "Project dependency scan complete",
    );

    return { projectId, discovered, created, skippedDuplicate };
  }

  /**
   * Scan all registered projects for cross-project dependencies.
   */
  async function scanAll(): Promise<ScanResult> {
    const projects = await projectStore.list();
    const perProject: ProjectScanResult[] = [];

    for (const project of projects) {
      const result = await scanProject(project.id);
      perProject.push(result);
    }

    const totalDiscovered = perProject.reduce((sum, r) => sum + r.discovered.length, 0);
    const totalCreated = perProject.reduce((sum, r) => sum + r.created, 0);

    log.info(
      { projectsScanned: projects.length, totalDiscovered, totalCreated },
      "Full dependency scan complete",
    );

    await eventBus.emit("task.status_changed", {
      taskId: "dependency-scan",
      from: "scanning",
      to: "complete",
    });

    return {
      projectsScanned: projects.length,
      totalDiscovered,
      totalCreated,
      perProject,
    };
  }

  /**
   * Auto-wire: listen for project creation events and set up periodic rescans.
   */
  function autoWire(): void {
    eventBus.on("task.created", (data) => {
      // When a new project-related task is created, re-scan
      void scanProject(data.projectId);
    });

    log.info("DependencyScanner auto-wired to events");
  }

  return { scanAll, scanProject, autoWire };
}
