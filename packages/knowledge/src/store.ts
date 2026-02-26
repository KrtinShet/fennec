import type postgres from "postgres";

export interface VectorSearchOptions {
  limit?: number;
  threshold?: number;
  projectId?: string;
  type?: string;
}

export interface VectorRecord {
  id: string;
  embedding: number[];
  content: string;
  metadata: Record<string, unknown>;
  projectId: string;
  type: string;
  createdAt: Date;
}

export interface VectorSearchResult {
  id: string;
  content: string;
  metadata: Record<string, unknown>;
  projectId: string;
  type: string;
  distance: number;
}

export class VectorStore {
  private readonly sql: postgres.Sql;

  constructor(sql: postgres.Sql) {
    this.sql = sql;
  }

  /** Ensure the pgvector extension and table exist. */
  async initialize(): Promise<void> {
    await this.sql`CREATE EXTENSION IF NOT EXISTS vector`;
    await this.sql`
      CREATE TABLE IF NOT EXISTS knowledge_embeddings (
        id          TEXT PRIMARY KEY,
        embedding   vector(1536) NOT NULL,
        content     TEXT NOT NULL,
        metadata    JSONB NOT NULL DEFAULT '{}',
        project_id  TEXT NOT NULL,
        type        TEXT NOT NULL,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `;
    await this.sql`
      CREATE INDEX IF NOT EXISTS idx_knowledge_embeddings_project
        ON knowledge_embeddings (project_id)
    `;
    await this.sql`
      CREATE INDEX IF NOT EXISTS idx_knowledge_embeddings_type
        ON knowledge_embeddings (type)
    `;
  }

  async insert(
    id: string,
    embedding: number[],
    content: string,
    metadata: Record<string, unknown>,
    projectId: string,
    type: string,
  ): Promise<void> {
    const vectorLiteral = `[${embedding.join(",")}]`;
    await this.sql`
      INSERT INTO knowledge_embeddings (id, embedding, content, metadata, project_id, type)
      VALUES (
        ${id},
        ${vectorLiteral}::vector,
        ${content},
        ${JSON.stringify(metadata)}::jsonb,
        ${projectId},
        ${type}
      )
      ON CONFLICT (id) DO UPDATE SET
        embedding  = EXCLUDED.embedding,
        content    = EXCLUDED.content,
        metadata   = EXCLUDED.metadata,
        project_id = EXCLUDED.project_id,
        type       = EXCLUDED.type
    `;
  }

  async search(
    queryEmbedding: number[],
    options: VectorSearchOptions = {},
  ): Promise<VectorSearchResult[]> {
    const limit = options.limit ?? 10;
    const threshold = options.threshold ?? 1.0; // cosine distance, lower = more similar
    const vectorLiteral = `[${queryEmbedding.join(",")}]`;

    // Build conditions dynamically
    const conditions: postgres.PendingQuery<postgres.Row[]>[] = [
      this.sql`(embedding <=> ${vectorLiteral}::vector) < ${threshold}`,
    ];

    if (options.projectId) {
      conditions.push(this.sql`project_id = ${options.projectId}`);
    }
    if (options.type) {
      conditions.push(this.sql`type = ${options.type}`);
    }

    // Combine with AND
    let whereClause = conditions[0]!;
    for (let i = 1; i < conditions.length; i++) {
      whereClause = this.sql`${whereClause} AND ${conditions[i]!}`;
    }

    const rows = await this.sql<VectorSearchResult[]>`
      SELECT
        id,
        content,
        metadata,
        project_id AS "projectId",
        type,
        (embedding <=> ${vectorLiteral}::vector) AS distance
      FROM knowledge_embeddings
      WHERE ${whereClause}
      ORDER BY distance ASC
      LIMIT ${limit}
    `;

    return rows;
  }

  async delete(id: string): Promise<void> {
    await this.sql`DELETE FROM knowledge_embeddings WHERE id = ${id}`;
  }

  async deleteByProject(projectId: string): Promise<void> {
    await this.sql`DELETE FROM knowledge_embeddings WHERE project_id = ${projectId}`;
  }
}
