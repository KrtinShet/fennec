import { describe, it, expect, vi } from "vitest";
import {
  documentRoutes,
  type DocumentStoreRoutes,
  type DocumentRecord,
  type DocumentVersionRecord,
} from "./documents.js";

const DOC: DocumentRecord = {
  id: "d1",
  projectId: "p1",
  title: "Getting Started",
  type: "markdown",
  content: "# Hello\nWorld",
  version: 2,
  parentId: null,
  createdAt: "2025-01-01T00:00:00Z",
  updatedAt: "2025-01-01T00:00:00Z",
};

const VERSION: DocumentVersionRecord = {
  id: 1,
  documentId: "d1",
  version: 1,
  content: "# Hello\nOld content",
  createdAt: "2025-01-01T00:00:00Z",
};

function makeStore(overrides?: Partial<DocumentStoreRoutes>): DocumentStoreRoutes {
  return {
    listDocuments: vi.fn().mockResolvedValue([DOC]),
    getDocument: vi.fn().mockResolvedValue(DOC),
    createDocument: vi.fn().mockResolvedValue(DOC),
    updateDocument: vi.fn().mockResolvedValue(DOC),
    deleteDocument: vi.fn().mockResolvedValue(true),
    getVersions: vi.fn().mockResolvedValue([VERSION]),
    getVersion: vi.fn().mockResolvedValue(VERSION),
    ...overrides,
  };
}

describe("documentRoutes", () => {
  describe("GET /api/documents", () => {
    it("returns all documents", async () => {
      const store = makeStore();
      const app = documentRoutes(store);
      const res = await app.request("/api/documents");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].title).toBe("Getting Started");
    });

    it("passes projectId filter", async () => {
      const store = makeStore();
      const app = documentRoutes(store);
      await app.request("/api/documents?projectId=p1");
      expect(store.listDocuments).toHaveBeenCalledWith({ projectId: "p1" });
    });

    it("passes type filter", async () => {
      const store = makeStore();
      const app = documentRoutes(store);
      await app.request("/api/documents?type=markdown");
      expect(store.listDocuments).toHaveBeenCalledWith({ type: "markdown" });
    });

    it("passes parentId=null filter", async () => {
      const store = makeStore();
      const app = documentRoutes(store);
      await app.request("/api/documents?parentId=null");
      expect(store.listDocuments).toHaveBeenCalledWith({ parentId: null });
    });

    it("calls without filter when no params", async () => {
      const store = makeStore();
      const app = documentRoutes(store);
      await app.request("/api/documents");
      expect(store.listDocuments).toHaveBeenCalledWith(undefined);
    });
  });

  describe("GET /api/documents/:id", () => {
    it("returns a document", async () => {
      const store = makeStore();
      const app = documentRoutes(store);
      const res = await app.request("/api/documents/d1");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.id).toBe("d1");
      expect(body.version).toBe(2);
    });

    it("returns 404 for missing document", async () => {
      const store = makeStore({ getDocument: vi.fn().mockResolvedValue(null) });
      const app = documentRoutes(store);
      const res = await app.request("/api/documents/nonexistent");
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error).toBe("Document not found");
    });
  });

  describe("POST /api/documents", () => {
    it("creates a document", async () => {
      const store = makeStore();
      const app = documentRoutes(store);
      const res = await app.request("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: "p1", title: "New Doc", type: "markdown", content: "# New" }),
      });
      expect(res.status).toBe(201);
      expect(store.createDocument).toHaveBeenCalledWith({
        projectId: "p1",
        title: "New Doc",
        type: "markdown",
        content: "# New",
      });
    });

    it("returns 400 when projectId missing", async () => {
      const store = makeStore();
      const app = documentRoutes(store);
      const res = await app.request("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "No Project", type: "markdown" }),
      });
      expect(res.status).toBe(400);
    });

    it("returns 400 when title missing", async () => {
      const store = makeStore();
      const app = documentRoutes(store);
      const res = await app.request("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: "p1", type: "markdown" }),
      });
      expect(res.status).toBe(400);
    });

    it("returns 400 when type missing", async () => {
      const store = makeStore();
      const app = documentRoutes(store);
      const res = await app.request("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: "p1", title: "No Type" }),
      });
      expect(res.status).toBe(400);
    });
  });

  describe("PATCH /api/documents/:id", () => {
    it("updates a document", async () => {
      const store = makeStore();
      const app = documentRoutes(store);
      const res = await app.request("/api/documents/d1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Updated" }),
      });
      expect(res.status).toBe(200);
      expect(store.updateDocument).toHaveBeenCalledWith("d1", { title: "Updated" });
    });

    it("returns 404 for missing document", async () => {
      const store = makeStore({ updateDocument: vi.fn().mockResolvedValue(null) });
      const app = documentRoutes(store);
      const res = await app.request("/api/documents/nonexistent", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Updated" }),
      });
      expect(res.status).toBe(404);
    });
  });

  describe("DELETE /api/documents/:id", () => {
    it("deletes a document", async () => {
      const store = makeStore();
      const app = documentRoutes(store);
      const res = await app.request("/api/documents/d1", { method: "DELETE" });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ok).toBe(true);
    });

    it("returns 404 for missing document", async () => {
      const store = makeStore({ deleteDocument: vi.fn().mockResolvedValue(false) });
      const app = documentRoutes(store);
      const res = await app.request("/api/documents/nonexistent", { method: "DELETE" });
      expect(res.status).toBe(404);
    });
  });

  describe("GET /api/documents/:id/versions", () => {
    it("returns version history", async () => {
      const store = makeStore();
      const app = documentRoutes(store);
      const res = await app.request("/api/documents/d1/versions");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].version).toBe(1);
    });

    it("returns 404 for missing document", async () => {
      const store = makeStore({ getDocument: vi.fn().mockResolvedValue(null) });
      const app = documentRoutes(store);
      const res = await app.request("/api/documents/nonexistent/versions");
      expect(res.status).toBe(404);
    });
  });

  describe("GET /api/documents/:id/versions/:version", () => {
    it("returns a specific version", async () => {
      const store = makeStore();
      const app = documentRoutes(store);
      const res = await app.request("/api/documents/d1/versions/1");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.version).toBe(1);
      expect(body.content).toBe("# Hello\nOld content");
    });

    it("returns 404 for missing document", async () => {
      const store = makeStore({ getDocument: vi.fn().mockResolvedValue(null) });
      const app = documentRoutes(store);
      const res = await app.request("/api/documents/nonexistent/versions/1");
      expect(res.status).toBe(404);
    });

    it("returns 404 for missing version", async () => {
      const store = makeStore({ getVersion: vi.fn().mockResolvedValue(null) });
      const app = documentRoutes(store);
      const res = await app.request("/api/documents/d1/versions/99");
      expect(res.status).toBe(404);
    });

    it("returns 400 for invalid version number", async () => {
      const store = makeStore();
      const app = documentRoutes(store);
      const res = await app.request("/api/documents/d1/versions/abc");
      expect(res.status).toBe(400);
    });
  });
});
