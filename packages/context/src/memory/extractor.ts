import { spawn } from "node:child_process";
import type { ExtractedMemory, MemoryCategory } from "./types.js";
import type { MemoryStore } from "./store.js";

/**
 * Valid memory categories for validation.
 */
const VALID_CATEGORIES: ReadonlySet<string> = new Set<MemoryCategory>([
  "gotcha",
  "convention",
  "pattern",
  "architecture",
  "environment",
  "preference",
]);

/**
 * Parse LLM output into extracted memories.
 * Expected format: one JSON array of objects with { category, content, confidence }.
 */
export function parseMemoryResponse(response: string): ExtractedMemory[] {
  // Try to find a JSON array in the response
  const arrayMatch = response.match(/\[[\s\S]*\]/);
  if (!arrayMatch) return [];

  try {
    const parsed: unknown = JSON.parse(arrayMatch[0]);
    if (!Array.isArray(parsed)) return [];

    const memories: ExtractedMemory[] = [];
    for (const item of parsed) {
      if (
        typeof item === "object" &&
        item !== null &&
        "category" in item &&
        "content" in item &&
        typeof (item as Record<string, unknown>)["category"] === "string" &&
        typeof (item as Record<string, unknown>)["content"] === "string"
      ) {
        const category = (item as Record<string, unknown>)["category"] as string;
        const content = (item as Record<string, unknown>)["content"] as string;
        const rawConfidence = (item as Record<string, unknown>)["confidence"];
        const confidence =
          typeof rawConfidence === "number"
            ? Math.max(0, Math.min(1, rawConfidence))
            : 0.5;

        if (VALID_CATEGORIES.has(category) && content.trim().length > 0) {
          memories.push({
            category: category as MemoryCategory,
            content: content.trim(),
            confidence,
          });
        }
      }
    }

    return memories;
  } catch {
    return [];
  }
}

/**
 * The prompt template for memory extraction.
 */
const EXTRACTION_PROMPT = `You are analyzing a completed AI agent session transcript. Extract durable knowledge that would be useful for future agent sessions working on this project.

Categories:
- gotcha: Surprising behaviors, edge cases, or traps that caught the agent
- convention: Coding conventions, naming patterns, or style rules discovered
- pattern: Reusable patterns, approaches, or solutions that worked well
- architecture: Architectural insights about the codebase structure
- environment: Environment setup, tooling, or configuration details
- preference: User/project preferences about how things should be done

Return a JSON array of objects with { category, content, confidence } where confidence is 0-1.
Only include genuinely useful, durable knowledge. Skip trivial observations.
Return [] if nothing worth remembering.

Session transcript:
`;

/**
 * Interface for the LLM call used by the extractor.
 * This allows injection of a mock for testing.
 */
export interface LlmCaller {
  call(prompt: string): Promise<string>;
}

/**
 * Create an LLM caller that uses the claude CLI with --print flag.
 */
export function createClaudeCliCaller(): LlmCaller {
  return {
    async call(prompt: string): Promise<string> {
      // Strip CLAUDECODE env vars to avoid blocking when spawned from within Claude Code
      const env = { ...process.env };
      for (const key of Object.keys(env)) {
        if (key === "CLAUDECODE" || key.startsWith("CLAUDE_CODE_")) {
          delete env[key];
        }
      }

      return new Promise((resolve, reject) => {
        const proc = spawn("claude", ["--print", "--model", "haiku"], {
          env,
          stdio: ["pipe", "pipe", "pipe"],
          timeout: 60_000,
        });

        const stdoutChunks: Buffer[] = [];

        proc.stdout.on("data", (data: Buffer) => {
          stdoutChunks.push(data);
        });

        proc.on("close", (code) => {
          const stdout = Buffer.concat(stdoutChunks).toString("utf-8");
          if (code === 0) {
            resolve(stdout);
          } else {
            reject(new Error(`claude CLI exited with code ${String(code)}`));
          }
        });

        proc.on("error", reject);

        proc.stdin.write(prompt);
        proc.stdin.end();
      });
    },
  };
}

/**
 * Extract durable knowledge from a completed agent session.
 */
export async function extractMemories(
  transcript: string,
  projectId: string,
  sessionId: string,
  store: MemoryStore,
  llm: LlmCaller,
): Promise<ExtractedMemory[]> {
  if (!transcript.trim()) return [];

  // Truncate very long transcripts to avoid token limits
  const truncated =
    transcript.length > 50_000
      ? transcript.slice(0, 25_000) + "\n\n[...truncated...]\n\n" + transcript.slice(-25_000)
      : transcript;

  const prompt = EXTRACTION_PROMPT + truncated;
  const response = await llm.call(prompt);
  const extracted = parseMemoryResponse(response);

  // Deduplicate against existing memories
  const results: ExtractedMemory[] = [];
  for (const mem of extracted) {
    const similar = await store.findSimilar(projectId, mem.content);
    if (similar.length === 0) {
      // New memory -- store it
      await store.create({
        projectId,
        category: mem.category,
        content: mem.content,
        confidence: mem.confidence,
        source: sessionId,
      });
      results.push(mem);
    } else {
      // Similar memory exists -- bump its hit count instead
      const existing = similar[0];
      if (existing) {
        await store.incrementHitCount(existing.id);
      }
    }
  }

  return results;
}
