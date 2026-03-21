import { spawn } from "node:child_process";
import type {
  CompiledContext,
  ContextCache,
  ContextChunk,
  ContextCompilerOptions,
  ContextSource,
  LlmRanker,
  TaskContext,
} from "./types.js";
import { DEFAULT_COMPILER_OPTIONS } from "./types.js";
import { createContextCache, buildCacheKey } from "./cache.js";

/**
 * Run a command with stdin input, returning stdout as a string.
 */
function runWithStdin(
  command: string,
  args: string[],
  input: string,
  env: NodeJS.ProcessEnv,
  timeoutMs: number,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn(command, args, {
      env,
      stdio: ["pipe", "pipe", "pipe"],
      timeout: timeoutMs,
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
        reject(new Error(`Process exited with code ${String(code)}`));
      }
    });

    proc.on("error", reject);

    proc.stdin.write(input);
    proc.stdin.end();
  });
}

/**
 * Build a system prompt from selected context chunks.
 */
function buildSystemPrompt(
  task: TaskContext,
  chunks: ContextChunk[],
): string {
  const parts: string[] = [];

  parts.push(
    `You are an autonomous AI development agent working on a task.`,
  );
  parts.push("");
  parts.push(`# Task: ${task.title}`);
  parts.push("");
  parts.push(task.description);
  parts.push("");
  parts.push(`Project path: ${task.projectPath}`);

  if (task.fileScope && task.fileScope.length > 0) {
    parts.push("");
    parts.push(`## File Scope`);
    parts.push("");
    parts.push(
      `You should focus on these files: ${task.fileScope.join(", ")}`,
    );
  }

  if (task.role) {
    parts.push("");
    parts.push(`## Role: ${task.role}`);
  }

  // Group chunks by source for clean organization
  const bySource = new Map<string, ContextChunk[]>();
  for (const chunk of chunks) {
    const existing = bySource.get(chunk.source);
    if (existing) {
      existing.push(chunk);
    } else {
      bySource.set(chunk.source, [chunk]);
    }
  }

  for (const [source, sourceChunks] of bySource) {
    parts.push("");
    parts.push(`# Context: ${source}`);
    parts.push("");
    for (const chunk of sourceChunks) {
      parts.push(chunk.content);
      parts.push("");
    }
  }

  return parts.join("\n");
}

/**
 * Create the default LLM ranker using the claude CLI.
 */
export function createClaudeRanker(): LlmRanker {
  return {
    async rank(
      task: TaskContext,
      chunks: ContextChunk[],
    ): Promise<ContextChunk[]> {
      if (chunks.length === 0) return [];
      if (chunks.length <= 3) {
        // Small number of chunks -- no need to rank, give all high relevance
        return chunks.map((c) => ({ ...c, relevance: 0.8 }));
      }

      // Build a summary of each chunk for the ranker
      const chunkSummaries = chunks
        .map((c, i) => `[${i}] (${c.source}) ${c.content.slice(0, 200)}...`)
        .join("\n");

      const prompt = `Given this task:
Title: ${task.title}
Description: ${task.description}

Rank these context chunks by relevance (0.0-1.0). Return a JSON array of numbers in order, one per chunk.
Example for 3 chunks: [0.9, 0.3, 0.7]

Chunks:
${chunkSummaries}

Return ONLY the JSON array of relevance scores:`;

      try {
        // Strip CLAUDECODE env vars
        const env = { ...process.env };
        for (const key of Object.keys(env)) {
          if (key === "CLAUDECODE" || key.startsWith("CLAUDE_CODE_")) {
            delete env[key];
          }
        }

        const stdout = await runWithStdin(
          "claude",
          ["--print", "--model", "haiku"],
          prompt,
          env,
          30_000,
        );

        // Parse scores from response
        const arrayMatch = stdout.match(/\[[\d.,\s]+\]/);
        if (arrayMatch) {
          const scores: unknown = JSON.parse(arrayMatch[0]);
          if (Array.isArray(scores)) {
            return chunks.map((chunk, i) => {
              const rawScore = scores[i];
              const score =
                typeof rawScore === "number"
                  ? Math.max(0, Math.min(1, rawScore))
                  : 0.5;
              return { ...chunk, relevance: score };
            });
          }
        }
      } catch {
        // LLM ranking failed -- fall back to equal relevance
      }

      // Fallback: give all chunks equal relevance
      return chunks.map((c) => ({ ...c, relevance: 0.5 }));
    },
  };
}

/**
 * Create a no-op ranker that assigns equal relevance to all chunks.
 * Useful when LLM ranking is disabled.
 */
export function createNoopRanker(): LlmRanker {
  return {
    async rank(
      _task: TaskContext,
      chunks: ContextChunk[],
    ): Promise<ContextChunk[]> {
      return chunks.map((c) => ({ ...c, relevance: 0.5 }));
    },
  };
}

/**
 * Select chunks that fit within the token budget, sorted by relevance.
 */
function selectChunks(
  chunks: ContextChunk[],
  maxTokens: number,
): ContextChunk[] {
  // Sort by relevance descending (highest relevance first)
  const sorted = [...chunks].sort(
    (a, b) => (b.relevance ?? 0) - (a.relevance ?? 0),
  );

  const selected: ContextChunk[] = [];
  let totalTokens = 0;

  for (const chunk of sorted) {
    if (totalTokens + chunk.tokenEstimate > maxTokens) continue;
    selected.push(chunk);
    totalTokens += chunk.tokenEstimate;
  }

  return selected;
}

/**
 * The main ContextCompiler. Gathers, ranks, and compiles context for agent dispatches.
 */
export class ContextCompiler {
  private readonly sources: Map<string, ContextSource>;
  private readonly options: ContextCompilerOptions;
  private readonly cache: ContextCache;
  private readonly ranker: LlmRanker;

  constructor(
    sources: Map<string, ContextSource>,
    options?: Partial<ContextCompilerOptions>,
    ranker?: LlmRanker,
    cache?: ContextCache,
  ) {
    this.sources = sources;
    this.options = { ...DEFAULT_COMPILER_OPTIONS, ...options };
    this.ranker =
      ranker ??
      (this.options.llmRanking ? createClaudeRanker() : createNoopRanker());
    this.cache =
      cache ?? createContextCache(this.options.cacheTtlMs);
  }

  /**
   * Compile context for a task. Returns a CompiledContext with system prompt
   * and selected chunks within the token budget.
   */
  async compile(task: TaskContext): Promise<CompiledContext> {
    // Determine which sources to use
    const sourceNames =
      this.options.sources.length > 0
        ? this.options.sources
        : [...this.sources.keys()];

    // 1. Check cache
    const cacheKey = buildCacheKey(task.taskId, task.projectId, sourceNames);
    const cached = this.cache.get(cacheKey);
    if (cached) return cached;

    // 2. Gather from all sources in parallel
    const gatherPromises: Promise<ContextChunk[]>[] = [];
    for (const name of sourceNames) {
      const source = this.sources.get(name);
      if (source) {
        gatherPromises.push(
          source.gather(task).catch(() => []),
        );
      }
    }

    const chunkArrays = await Promise.all(gatherPromises);
    const allChunks = chunkArrays.flat();

    // 3. Rank chunks by relevance
    const rankedChunks = await this.ranker.rank(task, allChunks);

    // 4. Select chunks within token budget
    const selectedChunks = selectChunks(rankedChunks, this.options.maxTokens);

    // 5. Build system prompt
    const systemPrompt = buildSystemPrompt(task, selectedChunks);

    // 6. Compute total tokens
    const totalTokens = selectedChunks.reduce(
      (sum, c) => sum + c.tokenEstimate,
      0,
    );

    // 7. Determine contributing sources
    const contributingSources = [
      ...new Set(selectedChunks.map((c) => c.source)),
    ];

    // 8. Build result
    const result: CompiledContext = {
      systemPrompt,
      chunks: selectedChunks,
      totalTokens,
      sources: contributingSources,
      compiledAt: new Date(),
      cacheKey,
    };

    // 9. Cache result
    this.cache.set(cacheKey, result);

    return result;
  }

  /**
   * Invalidate cached context for a task.
   */
  invalidate(taskId: string, projectId: string): void {
    const sourceNames =
      this.options.sources.length > 0
        ? this.options.sources
        : [...this.sources.keys()];
    const cacheKey = buildCacheKey(taskId, projectId, sourceNames);
    this.cache.invalidate(cacheKey);
  }

  /**
   * Clear the entire cache.
   */
  clearCache(): void {
    this.cache.clear();
  }
}
