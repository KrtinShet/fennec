import type { KnowledgeEntry } from "@fennec/core";
import type { EmbeddingProvider } from "./embeddings.js";
import type { VectorStore } from "./store.js";

/** Rough estimate: 1 token ~ 4 characters for English text. */
const CHARS_PER_TOKEN = 4;
const MAX_CHUNK_TOKENS = 512;
const MAX_CHUNK_CHARS = MAX_CHUNK_TOKENS * CHARS_PER_TOKEN;

export interface ChunkMetadata extends Record<string, unknown> {
  sourceId: string;
  sourceType: KnowledgeEntry["type"];
  chunkIndex: number;
  projectId: string;
  timestamp: string;
}

export interface Chunk {
  id: string;
  text: string;
  metadata: ChunkMetadata;
}

export class ContentIndexer {
  private readonly embeddings: EmbeddingProvider;
  private readonly store: VectorStore;

  constructor(embeddings: EmbeddingProvider, store: VectorStore) {
    this.embeddings = embeddings;
    this.store = store;
  }

  /** Index a knowledge entry: chunk, embed, and store. */
  async index(entry: KnowledgeEntry): Promise<void> {
    const chunks = this.chunk(entry);

    if (chunks.length === 0) return;

    const texts = chunks.map((c) => c.text);
    const vectors = await this.embeddings.embedBatch(texts);

    // Store all chunks
    await Promise.all(
      chunks.map((chunk, i) =>
        this.store.insert(
          chunk.id,
          vectors[i]!,
          chunk.text,
          chunk.metadata,
          entry.projectId,
          entry.type,
        ),
      ),
    );
  }

  /** Split content into chunks suitable for embedding. */
  chunk(entry: KnowledgeEntry): Chunk[] {
    const paragraphs = splitParagraphs(entry.content);
    const merged = mergeParagraphs(paragraphs, MAX_CHUNK_CHARS);
    const timestamp = new Date().toISOString();

    return merged.map((text, i) => ({
      id: `${entry.id}:${i}`,
      text,
      metadata: {
        ...entry.metadata,
        sourceId: entry.id,
        sourceType: entry.type,
        chunkIndex: i,
        projectId: entry.projectId,
        timestamp,
      },
    }));
  }
}

/** Split text on double-newlines (paragraph boundaries). */
function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

/**
 * Merge small paragraphs together until the combined length approaches
 * maxChars, and split oversized paragraphs into smaller pieces.
 */
function mergeParagraphs(paragraphs: string[], maxChars: number): string[] {
  const chunks: string[] = [];
  let current = "";

  for (const para of paragraphs) {
    // If the paragraph itself is too large, flush current and split it
    if (para.length > maxChars) {
      if (current.length > 0) {
        chunks.push(current);
        current = "";
      }
      for (const piece of splitLongText(para, maxChars)) {
        chunks.push(piece);
      }
      continue;
    }

    // Would appending exceed the limit?
    const combined =
      current.length > 0 ? `${current}\n\n${para}` : para;
    if (combined.length > maxChars && current.length > 0) {
      chunks.push(current);
      current = para;
    } else {
      current = combined;
    }
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks;
}

/** Split a long string at word boundaries to stay under maxChars. */
function splitLongText(text: string, maxChars: number): string[] {
  const pieces: string[] = [];
  const words = text.split(/\s+/);
  let current = "";

  for (const word of words) {
    const next = current.length > 0 ? `${current} ${word}` : word;
    if (next.length > maxChars && current.length > 0) {
      pieces.push(current);
      current = word;
    } else {
      current = next;
    }
  }

  if (current.length > 0) {
    pieces.push(current);
  }

  return pieces;
}
