import { Hono } from "hono";

export interface DocumentRecord {
  id: string;
  projectId: string;
  title: string;
  type: string;
  content: string;
  version: number;
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentVersionRecord {
  id: number;
  documentId: string;
  version: number;
  content: string;
  createdAt: string;
}

export interface DocumentStoreRoutes {
  listDocuments(filter?: { projectId?: string; type?: string; parentId?: string | null }): Promise<DocumentRecord[]>;
  getDocument(id: string): Promise<DocumentRecord | null>;
  createDocument(data: { projectId: string; title: string; type: string; content?: string; parentId?: string }): Promise<DocumentRecord>;
  updateDocument(id: string, data: { title?: string; content?: string; parentId?: string | null }): Promise<DocumentRecord | null>;
  deleteDocument(id: string): Promise<boolean>;
  getVersions(documentId: string): Promise<DocumentVersionRecord[]>;
  getVersion(documentId: string, version: number): Promise<DocumentVersionRecord | null>;
}

export function documentRoutes(store: DocumentStoreRoutes): Hono {
  const app = new Hono();

  app.get("/api/documents", async (c) => {
    const projectId = c.req.query("projectId");
    const type = c.req.query("type");
    const parentId = c.req.query("parentId");
    const filter: { projectId?: string; type?: string; parentId?: string | null } = {};
    if (projectId) filter.projectId = projectId;
    if (type) filter.type = type;
    if (parentId !== undefined) filter.parentId = parentId === "null" ? null : parentId;
    const docs = await store.listDocuments(Object.keys(filter).length > 0 ? filter : undefined);
    return c.json(docs);
  });

  app.get("/api/documents/:id", async (c) => {
    const doc = await store.getDocument(c.req.param("id"));
    if (!doc) {
      return c.json({ error: "Document not found" }, 404);
    }
    return c.json(doc);
  });

  app.post("/api/documents", async (c) => {
    const body = await c.req.json<{
      projectId: string;
      title: string;
      type: string;
      content?: string;
      parentId?: string;
    }>();
    if (!body.projectId) {
      return c.json({ error: "projectId is required" }, 400);
    }
    if (!body.title || !body.type) {
      return c.json({ error: "title and type are required" }, 400);
    }
    const doc = await store.createDocument(body);
    return c.json(doc, 201);
  });

  app.patch("/api/documents/:id", async (c) => {
    const body = await c.req.json<{ title?: string; content?: string; parentId?: string | null }>();
    const doc = await store.updateDocument(c.req.param("id"), body);
    if (!doc) {
      return c.json({ error: "Document not found" }, 404);
    }
    return c.json(doc);
  });

  app.delete("/api/documents/:id", async (c) => {
    const deleted = await store.deleteDocument(c.req.param("id"));
    if (!deleted) {
      return c.json({ error: "Document not found" }, 404);
    }
    return c.json({ ok: true });
  });

  app.get("/api/documents/:id/versions", async (c) => {
    const doc = await store.getDocument(c.req.param("id"));
    if (!doc) {
      return c.json({ error: "Document not found" }, 404);
    }
    const versions = await store.getVersions(c.req.param("id"));
    return c.json(versions);
  });

  app.get("/api/documents/:id/versions/:version", async (c) => {
    const doc = await store.getDocument(c.req.param("id"));
    if (!doc) {
      return c.json({ error: "Document not found" }, 404);
    }
    const versionNum = parseInt(c.req.param("version"), 10);
    if (isNaN(versionNum)) {
      return c.json({ error: "Invalid version number" }, 400);
    }
    const version = await store.getVersion(c.req.param("id"), versionNum);
    if (!version) {
      return c.json({ error: "Version not found" }, 404);
    }
    return c.json(version);
  });

  return app;
}
