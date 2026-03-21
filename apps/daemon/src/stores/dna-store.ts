import { eq, and } from "drizzle-orm";
import type { Database } from "@fennec/db";

// ---------------------------------------------------------------------------
// Record types
// ---------------------------------------------------------------------------

export interface ProjectDNARecord {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  stack: string[];
  packageManager: string | null;
  testFramework: string | null;
  buildTool: string | null;
  language: string | null;
  monorepo: boolean;
  conventions: Record<string, unknown>;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface DNADecisionRecord {
  id: string;
  dnaId: string;
  title: string;
  rationale: string | null;
  category: string | null;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Input types
// ---------------------------------------------------------------------------

export interface UpsertDNAInput {
  projectId: string;
  name: string;
  description?: string | null;
  stack?: string[];
  packageManager?: string | null;
  testFramework?: string | null;
  buildTool?: string | null;
  language?: string | null;
  monorepo?: boolean;
  conventions?: Record<string, unknown>;
  status?: string;
}

export interface AddDecisionInput {
  title: string;
  rationale?: string | null;
  category?: string | null;
  pinned?: boolean;
}

// ---------------------------------------------------------------------------
// Store interface
// ---------------------------------------------------------------------------

export interface DNAStore {
  get(projectId: string): Promise<ProjectDNARecord | null>;
  upsert(data: UpsertDNAInput): Promise<ProjectDNARecord>;
  updateStatus(projectId: string, status: string): Promise<ProjectDNARecord | null>;
  delete(projectId: string): Promise<boolean>;
  listDecisions(dnaId: string, options?: { pinnedOnly?: boolean }): Promise<DNADecisionRecord[]>;
  addDecision(dnaId: string, data: AddDecisionInput): Promise<DNADecisionRecord>;
  updateDecision(id: string, data: Partial<AddDecisionInput>): Promise<DNADecisionRecord | null>;
  deleteDecision(id: string): Promise<boolean>;
  pinDecision(id: string, pinned: boolean): Promise<DNADecisionRecord | null>;
}

// ---------------------------------------------------------------------------
// Placeholder Drizzle implementation
// ---------------------------------------------------------------------------

/**
 * Placeholder implementation — expects `projectDna` and `dnaDecisions` tables
 * to be defined in the `@fennec/db` schema. Replace table references once
 * the Drizzle schema is created.
 */
export class DrizzleDNAStore implements DNAStore {
  constructor(private db: Database) {}

  async get(projectId: string): Promise<ProjectDNARecord | null> {
    // Placeholder: query `projectDna` table
    // const rows = await this.db.select().from(projectDna).where(eq(projectDna.projectId, projectId));
    // return rows[0] ? toRecord(rows[0]) : null;
    void projectId;
    void this.db;
    return null;
  }

  async upsert(data: UpsertDNAInput): Promise<ProjectDNARecord> {
    // Placeholder: insert-or-update into `projectDna`
    // const existing = await this.get(data.projectId);
    // if (existing) { update } else { insert }
    const now = new Date().toISOString();
    return {
      id: crypto.randomUUID(),
      projectId: data.projectId,
      name: data.name,
      description: data.description ?? null,
      stack: data.stack ?? [],
      packageManager: data.packageManager ?? null,
      testFramework: data.testFramework ?? null,
      buildTool: data.buildTool ?? null,
      language: data.language ?? null,
      monorepo: data.monorepo ?? false,
      conventions: data.conventions ?? {},
      status: data.status ?? "active",
      createdAt: now,
      updatedAt: now,
    };
  }

  async updateStatus(projectId: string, status: string): Promise<ProjectDNARecord | null> {
    // Placeholder: update `projectDna.status` where projectId matches
    // const rows = await this.db.update(projectDna).set({ status, updatedAt: new Date() })
    //   .where(eq(projectDna.projectId, projectId)).returning();
    void projectId;
    void status;
    void this.db;
    return null;
  }

  async delete(projectId: string): Promise<boolean> {
    // Placeholder: delete from `projectDna` where projectId matches
    // const result = await this.db.delete(projectDna).where(eq(projectDna.projectId, projectId));
    void projectId;
    void this.db;
    return false;
  }

  async listDecisions(dnaId: string, options?: { pinnedOnly?: boolean }): Promise<DNADecisionRecord[]> {
    // Placeholder: select from `dnaDecisions` where dnaId matches
    // const conditions = [eq(dnaDecisions.dnaId, dnaId)];
    // if (options?.pinnedOnly) conditions.push(eq(dnaDecisions.pinned, true));
    void dnaId;
    void options;
    void this.db;
    void eq;
    void and;
    return [];
  }

  async addDecision(dnaId: string, data: AddDecisionInput): Promise<DNADecisionRecord> {
    // Placeholder: insert into `dnaDecisions`
    const now = new Date().toISOString();
    return {
      id: crypto.randomUUID(),
      dnaId,
      title: data.title,
      rationale: data.rationale ?? null,
      category: data.category ?? null,
      pinned: data.pinned ?? false,
      createdAt: now,
      updatedAt: now,
    };
  }

  async updateDecision(id: string, data: Partial<AddDecisionInput>): Promise<DNADecisionRecord | null> {
    // Placeholder: update `dnaDecisions` by id
    void id;
    void data;
    void this.db;
    return null;
  }

  async deleteDecision(id: string): Promise<boolean> {
    // Placeholder: delete from `dnaDecisions` by id
    void id;
    void this.db;
    return false;
  }

  async pinDecision(id: string, pinned: boolean): Promise<DNADecisionRecord | null> {
    // Placeholder: update `dnaDecisions.pinned` by id
    void id;
    void pinned;
    void this.db;
    return null;
  }
}
