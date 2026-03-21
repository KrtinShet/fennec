// TODO: Replace with Drizzle implementation when project_dependencies schema is added

// ── Types ──────────────────────────────────────────────

export interface DependencyRecord {
  id: string;
  projectId: string;
  dependsOnProjectId: string;
  dependencyType: "workspace" | "npm" | "manual";
  createdAt: string;
}

export interface DependencyStoreCreateData {
  projectId: string;
  dependsOnProjectId: string;
  dependencyType: "workspace" | "npm" | "manual";
}

// ── Interface ──────────────────────────────────────────

export interface DependencyStore {
  list(projectId: string): Promise<DependencyRecord[]>;
  listAll(): Promise<DependencyRecord[]>;
  create(data: DependencyStoreCreateData): Promise<DependencyRecord>;
  delete(id: string): Promise<void>;
}

// ── In-memory placeholder ──────────────────────────────

let nextId = 1;

export class InMemoryDependencyStore implements DependencyStore {
  private records = new Map<string, DependencyRecord>();

  async list(projectId: string): Promise<DependencyRecord[]> {
    return Array.from(this.records.values()).filter(
      (r) => r.projectId === projectId,
    );
  }

  async listAll(): Promise<DependencyRecord[]> {
    return Array.from(this.records.values());
  }

  async create(data: DependencyStoreCreateData): Promise<DependencyRecord> {
    const id = `dep-${nextId++}`;
    const record: DependencyRecord = {
      id,
      projectId: data.projectId,
      dependsOnProjectId: data.dependsOnProjectId,
      dependencyType: data.dependencyType,
      createdAt: new Date().toISOString(),
    };
    this.records.set(id, record);
    return record;
  }

  async delete(id: string): Promise<void> {
    this.records.delete(id);
  }
}
