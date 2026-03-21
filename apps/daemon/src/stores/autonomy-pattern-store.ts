// TODO: Replace with Drizzle implementation when autonomy_patterns schema is added

// ── Types ──────────────────────────────────────────────

export type PatternType = "file_extension" | "directory" | "gate_type";

export interface AutonomyPatternRecord {
  id: string;
  projectId: string;
  patternType: PatternType;
  patternValue: string;
  approvedCount: number;
  rejectedCount: number;
  totalOccurrences: number;
  emaApprovalRate: number;
  updatedAt: string;
}

export interface AutonomyPatternUpsertData {
  projectId: string;
  patternType: PatternType;
  patternValue: string;
  approved: boolean;
}

// ── Interface ──────────────────────────────────────────

export interface AutonomyPatternStore {
  get(
    projectId: string,
    patternType: PatternType,
    patternValue: string,
  ): Promise<AutonomyPatternRecord | null>;
  upsert(data: AutonomyPatternUpsertData): Promise<AutonomyPatternRecord>;
  list(projectId: string): Promise<AutonomyPatternRecord[]>;
  getHighConfidence(
    projectId: string,
    minRate: number,
    minOccurrences: number,
  ): Promise<AutonomyPatternRecord[]>;
  delete(id: string): Promise<void>;
}

// ── EMA smoothing factor ───────────────────────────────

const EMA_ALPHA = 0.3;

// ── In-memory placeholder ──────────────────────────────

let nextId = 1;

function compoundKey(
  projectId: string,
  patternType: PatternType,
  patternValue: string,
): string {
  return `${projectId}::${patternType}::${patternValue}`;
}

export class InMemoryAutonomyPatternStore implements AutonomyPatternStore {
  private records = new Map<string, AutonomyPatternRecord>();
  private keyToId = new Map<string, string>();

  async get(
    projectId: string,
    patternType: PatternType,
    patternValue: string,
  ): Promise<AutonomyPatternRecord | null> {
    const key = compoundKey(projectId, patternType, patternValue);
    const id = this.keyToId.get(key);
    if (!id) return null;
    return this.records.get(id) ?? null;
  }

  async upsert(data: AutonomyPatternUpsertData): Promise<AutonomyPatternRecord> {
    const key = compoundKey(data.projectId, data.patternType, data.patternValue);
    const existingId = this.keyToId.get(key);
    const existing = existingId ? this.records.get(existingId) : undefined;

    if (existing) {
      const newApproved = existing.approvedCount + (data.approved ? 1 : 0);
      const newRejected = existing.rejectedCount + (data.approved ? 0 : 1);
      const newTotal = existing.totalOccurrences + 1;
      const sample = data.approved ? 1 : 0;
      const newEma = EMA_ALPHA * sample + (1 - EMA_ALPHA) * existing.emaApprovalRate;

      const updated: AutonomyPatternRecord = {
        ...existing,
        approvedCount: newApproved,
        rejectedCount: newRejected,
        totalOccurrences: newTotal,
        emaApprovalRate: newEma,
        updatedAt: new Date().toISOString(),
      };
      this.records.set(existing.id, updated);
      return updated;
    }

    const id = `pat-${nextId++}`;
    const record: AutonomyPatternRecord = {
      id,
      projectId: data.projectId,
      patternType: data.patternType,
      patternValue: data.patternValue,
      approvedCount: data.approved ? 1 : 0,
      rejectedCount: data.approved ? 0 : 1,
      totalOccurrences: 1,
      emaApprovalRate: data.approved ? 1 : 0,
      updatedAt: new Date().toISOString(),
    };
    this.records.set(id, record);
    this.keyToId.set(key, id);
    return record;
  }

  async list(projectId: string): Promise<AutonomyPatternRecord[]> {
    return Array.from(this.records.values()).filter(
      (r) => r.projectId === projectId,
    );
  }

  async getHighConfidence(
    projectId: string,
    minRate: number,
    minOccurrences: number,
  ): Promise<AutonomyPatternRecord[]> {
    return Array.from(this.records.values()).filter(
      (r) =>
        r.projectId === projectId &&
        r.emaApprovalRate >= minRate &&
        r.totalOccurrences >= minOccurrences,
    );
  }

  async delete(id: string): Promise<void> {
    const record = this.records.get(id);
    if (record) {
      const key = compoundKey(record.projectId, record.patternType, record.patternValue);
      this.keyToId.delete(key);
      this.records.delete(id);
    }
  }
}
