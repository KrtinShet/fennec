import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createDNARefresher,
  hasSignificantChanges,
  type DNARefresherDeps,
  type ProjectForDNA,
} from "./dna-refresher.js";
import type { DNAStore, ProjectDNARecord } from "../stores/dna-store.js";
import { EventBus } from "@fennec/core";
import pino from "pino";

// ── Helpers ────────────────────────────────────────────

function makeLogger() {
  return pino({ level: "silent" });
}

function makeDnaRecord(
  projectId: string,
  overrides?: Partial<ProjectDNARecord>,
): ProjectDNARecord {
  return {
    id: `dna-${projectId}`,
    projectId,
    name: `project-${projectId}`,
    description: null,
    stack: ["typescript"],
    packageManager: "pnpm",
    testFramework: "vitest",
    buildTool: "tsc",
    language: "typescript",
    monorepo: false,
    conventions: {},
    status: "active",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeDnaStore(
  records: Map<string, ProjectDNARecord>,
): DNAStore {
  return {
    async get(projectId: string) {
      return records.get(projectId) ?? null;
    },
    async upsert(data) {
      const now = new Date().toISOString();
      const record = makeDnaRecord(data.projectId, {
        name: data.name,
        status: data.status ?? "active",
        updatedAt: now,
      });
      records.set(data.projectId, record);
      return record;
    },
    async updateStatus(projectId: string, status: string) {
      const existing = records.get(projectId);
      if (!existing) return null;
      const updated = { ...existing, status, updatedAt: new Date().toISOString() };
      records.set(projectId, updated);
      return updated;
    },
    async delete(projectId: string) {
      return records.delete(projectId);
    },
    async listDecisions() {
      return [];
    },
    async addDecision(_dnaId, data) {
      return {
        id: "d-1",
        dnaId: _dnaId,
        title: data.title,
        rationale: data.rationale ?? null,
        category: data.category ?? null,
        pinned: data.pinned ?? false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    },
    async updateDecision() {
      return null;
    },
    async deleteDecision() {
      return false;
    },
    async pinDecision() {
      return null;
    },
  };
}

function makeProjectStore(
  projects: ProjectForDNA[],
): DNARefresherDeps["projectStore"] {
  return {
    async list() {
      return projects;
    },
    async get(id: string) {
      return projects.find((p) => p.id === id) ?? null;
    },
  };
}

// ── hasSignificantChanges ─────────────────────────────

describe("hasSignificantChanges", () => {
  it("returns true for package.json changes", () => {
    expect(hasSignificantChanges(["package.json"])).toBe(true);
    expect(hasSignificantChanges(["apps/daemon/package.json"])).toBe(true);
  });

  it("returns true for tsconfig changes", () => {
    expect(hasSignificantChanges(["tsconfig.json"])).toBe(true);
    expect(hasSignificantChanges(["tsconfig.base.json"])).toBe(true);
  });

  it("returns true for CLAUDE.md changes", () => {
    expect(hasSignificantChanges(["CLAUDE.md"])).toBe(true);
  });

  it("returns true for Dockerfile changes", () => {
    expect(hasSignificantChanges(["Dockerfile"])).toBe(true);
  });

  it("returns false for regular source files", () => {
    expect(hasSignificantChanges(["src/index.ts"])).toBe(false);
    expect(hasSignificantChanges(["src/services/auth.ts"])).toBe(false);
  });

  it("returns true if any file is significant", () => {
    expect(
      hasSignificantChanges(["src/index.ts", "package.json", "src/utils.ts"]),
    ).toBe(true);
  });

  it("returns false for empty array", () => {
    expect(hasSignificantChanges([])).toBe(false);
  });
});

// ── createDNARefresher ────────────────────────────────

describe("createDNARefresher", () => {
  let eventBus: EventBus;

  beforeEach(() => {
    eventBus = new EventBus();
  });

  describe("checkStaleness", () => {
    it("returns true when no DNA exists", async () => {
      const records = new Map<string, ProjectDNARecord>();
      const refresher = createDNARefresher({
        dnaStore: makeDnaStore(records),
        projectStore: makeProjectStore([]),
        eventBus,
        log: makeLogger(),
      });

      const isStale = await refresher.checkStaleness("p1");
      expect(isStale).toBe(true);
    });

    it("returns false when DNA was recently updated", async () => {
      const records = new Map<string, ProjectDNARecord>();
      records.set("p1", makeDnaRecord("p1", { updatedAt: new Date().toISOString() }));

      const refresher = createDNARefresher({
        dnaStore: makeDnaStore(records),
        projectStore: makeProjectStore([]),
        eventBus,
        log: makeLogger(),
      });

      const isStale = await refresher.checkStaleness("p1", 7);
      expect(isStale).toBe(false);
    });

    it("returns true when DNA is older than threshold", async () => {
      const records = new Map<string, ProjectDNARecord>();
      const oldDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000); // 10 days ago
      records.set("p1", makeDnaRecord("p1", { updatedAt: oldDate.toISOString() }));

      const refresher = createDNARefresher({
        dnaStore: makeDnaStore(records),
        projectStore: makeProjectStore([]),
        eventBus,
        log: makeLogger(),
      });

      const isStale = await refresher.checkStaleness("p1", 7);
      expect(isStale).toBe(true);
    });

    it("uses default maxAgeDays of 7", async () => {
      const records = new Map<string, ProjectDNARecord>();
      const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
      records.set("p1", makeDnaRecord("p1", { updatedAt: fiveDaysAgo.toISOString() }));

      const refresher = createDNARefresher({
        dnaStore: makeDnaStore(records),
        projectStore: makeProjectStore([]),
        eventBus,
        log: makeLogger(),
      });

      const isStale = await refresher.checkStaleness("p1");
      expect(isStale).toBe(false);
    });
  });

  describe("refreshAllStale", () => {
    it("refreshes stale projects and returns count", async () => {
      const records = new Map<string, ProjectDNARecord>();
      const oldDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      records.set("p1", makeDnaRecord("p1", { updatedAt: oldDate }));
      // p2 has no DNA → also stale

      const projects: ProjectForDNA[] = [
        { id: "p1", name: "old-project", repoPath: "/nonexistent/old" },
        { id: "p2", name: "new-project", repoPath: "/nonexistent/new" },
      ];

      const refresher = createDNARefresher({
        dnaStore: makeDnaStore(records),
        projectStore: makeProjectStore(projects),
        eventBus,
        log: makeLogger(),
      });

      // Both projects are stale, but refresh will fail gracefully for
      // nonexistent paths since scanProject will throw/return defaults
      const refreshed = await refresher.refreshAllStale(7);
      expect(refreshed).toBe(2);
    });

    it("returns 0 when no projects are stale", async () => {
      const records = new Map<string, ProjectDNARecord>();
      const now = new Date().toISOString();
      records.set("p1", makeDnaRecord("p1", { updatedAt: now }));

      const projects: ProjectForDNA[] = [
        { id: "p1", name: "fresh-project", repoPath: "/nonexistent/fresh" },
      ];

      const refresher = createDNARefresher({
        dnaStore: makeDnaStore(records),
        projectStore: makeProjectStore(projects),
        eventBus,
        log: makeLogger(),
      });

      const refreshed = await refresher.refreshAllStale(7);
      expect(refreshed).toBe(0);
    });
  });

  describe("refresh", () => {
    it("does nothing when project not found", async () => {
      const records = new Map<string, ProjectDNARecord>();
      const dnaStore = makeDnaStore(records);
      const upsertSpy = vi.spyOn(dnaStore, "upsert");

      const refresher = createDNARefresher({
        dnaStore,
        projectStore: makeProjectStore([]),
        eventBus,
        log: makeLogger(),
      });

      await refresher.refresh("nonexistent");
      expect(upsertSpy).not.toHaveBeenCalled();
    });
  });

  describe("autoWire", () => {
    it("subscribes to events without errors", () => {
      const records = new Map<string, ProjectDNARecord>();

      const refresher = createDNARefresher({
        dnaStore: makeDnaStore(records),
        projectStore: makeProjectStore([]),
        eventBus,
        log: makeLogger(),
      });

      expect(() => refresher.autoWire()).not.toThrow();
    });
  });
});
