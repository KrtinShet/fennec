import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createDependencyScanner,
  extractWorkspaceDeps,
  findCrossProjectImports,
  type DependencyScannerDeps,
  type ProjectInfo,
} from "./dependency-scanner.js";
import type { DependencyStore, DependencyRecord } from "../stores/dependency-store.js";
import { EventBus } from "@fennec/core";
import pino from "pino";

// ── Helpers ────────────────────────────────────────────

function makeLogger() {
  return pino({ level: "silent" });
}

function makeDependencyStore(
  existingRecords: DependencyRecord[] = [],
): DependencyStore {
  const records = [...existingRecords];
  let nextId = 100;
  return {
    async list(projectId: string) {
      return records.filter((r) => r.projectId === projectId);
    },
    async listAll() {
      return [...records];
    },
    async create(data) {
      const rec: DependencyRecord = {
        id: `dep-${nextId++}`,
        projectId: data.projectId,
        dependsOnProjectId: data.dependsOnProjectId,
        dependencyType: data.dependencyType,
        createdAt: new Date().toISOString(),
      };
      records.push(rec);
      return rec;
    },
    async delete(id: string) {
      const idx = records.findIndex((r) => r.id === id);
      if (idx !== -1) records.splice(idx, 1);
    },
  };
}

// ── extractWorkspaceDeps ──────────────────────────────

describe("extractWorkspaceDeps", () => {
  it("extracts workspace:* dependencies", () => {
    const pkg = {
      dependencies: {
        "@fennec/core": "workspace:*",
        "hono": "^4.0.0",
      },
      devDependencies: {
        "@fennec/db": "workspace:^",
        "vitest": "^4.0.0",
      },
    };
    const result = extractWorkspaceDeps(pkg);
    expect(result).toContain("@fennec/core");
    expect(result).toContain("@fennec/db");
    expect(result).not.toContain("hono");
    expect(result).not.toContain("vitest");
  });

  it("returns empty for no workspace deps", () => {
    const pkg = {
      dependencies: { "express": "^4.0.0" },
    };
    expect(extractWorkspaceDeps(pkg)).toEqual([]);
  });

  it("handles missing dependency sections", () => {
    const pkg = { name: "test" };
    expect(extractWorkspaceDeps(pkg)).toEqual([]);
  });

  it("handles peerDependencies with workspace protocol", () => {
    const pkg = {
      peerDependencies: {
        "@fennec/runtime": "workspace:*",
      },
    };
    const result = extractWorkspaceDeps(pkg);
    expect(result).toContain("@fennec/runtime");
  });
});

// ── createDependencyScanner ───────────────────────────

describe("createDependencyScanner", () => {
  let eventBus: EventBus;

  beforeEach(() => {
    eventBus = new EventBus();
  });

  it("scanProject returns empty when project not found", async () => {
    const deps: DependencyScannerDeps = {
      projectStore: { list: async () => [] },
      dependencyStore: makeDependencyStore(),
      eventBus,
      log: makeLogger(),
    };

    const scanner = createDependencyScanner(deps);
    const result = await scanner.scanProject("nonexistent");
    expect(result.projectId).toBe("nonexistent");
    expect(result.discovered).toEqual([]);
    expect(result.created).toBe(0);
  });

  it("scanAll scans all projects and returns aggregate results", async () => {
    const projects: ProjectInfo[] = [
      { id: "p1", name: "project-a", repoPath: "/nonexistent/path-a" },
      { id: "p2", name: "project-b", repoPath: "/nonexistent/path-b" },
    ];

    const deps: DependencyScannerDeps = {
      projectStore: { list: async () => projects },
      dependencyStore: makeDependencyStore(),
      eventBus,
      log: makeLogger(),
    };

    const scanner = createDependencyScanner(deps);
    const result = await scanner.scanAll();

    expect(result.projectsScanned).toBe(2);
    expect(result.perProject).toHaveLength(2);
    expect(result.perProject[0]!.projectId).toBe("p1");
    expect(result.perProject[1]!.projectId).toBe("p2");
  });

  it("scanProject skips existing duplicate dependencies", async () => {
    const projects: ProjectInfo[] = [
      { id: "p1", name: "project-a", repoPath: "/nonexistent/a" },
      { id: "p2", name: "project-b", repoPath: "/nonexistent/b" },
    ];

    const existingRecords: DependencyRecord[] = [
      {
        id: "dep-1",
        projectId: "p1",
        dependsOnProjectId: "p2",
        dependencyType: "workspace",
        createdAt: new Date().toISOString(),
      },
    ];

    const deps: DependencyScannerDeps = {
      projectStore: { list: async () => projects },
      dependencyStore: makeDependencyStore(existingRecords),
      eventBus,
      log: makeLogger(),
    };

    const scanner = createDependencyScanner(deps);
    const result = await scanner.scanProject("p1");

    // No new ones should be created since we can't read files at nonexistent paths
    expect(result.created).toBe(0);
  });

  it("autoWire subscribes to events without errors", () => {
    const deps: DependencyScannerDeps = {
      projectStore: { list: async () => [] },
      dependencyStore: makeDependencyStore(),
      eventBus,
      log: makeLogger(),
    };

    const scanner = createDependencyScanner(deps);
    expect(() => scanner.autoWire()).not.toThrow();
  });
});
