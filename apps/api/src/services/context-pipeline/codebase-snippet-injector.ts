// ---------------------------------------------------------------------------
// E42-S03 Codebase Snippet Injector
// ---------------------------------------------------------------------------
// Searches a sandbox project tree for relevant files, extracts symbol
// definitions, gathers recent git diffs, and produces ContextFragment[]
// that fit within a configurable token budget.
// ---------------------------------------------------------------------------

import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import type { ContextFragment, PipelineConfig } from "@fennec/types";

const execFileAsync = promisify(execFile);

// ─── Constants ──────────────────────────────────────────────────────────────

const CHARS_PER_TOKEN = 4;
const MAX_FILE_SIZE_BYTES = 256 * 1024; // ignore files > 256 KB
const MAX_DIFF_LINES = 500;

/** Extensions considered source code. */
const CODE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".py",
  ".go",
  ".rs",
  ".java",
  ".kt",
  ".rb",
  ".php",
  ".c",
  ".cpp",
  ".h",
  ".hpp",
  ".cs",
  ".swift",
  ".vue",
  ".svelte",
  ".sql",
  ".sh",
  ".bash",
  ".zsh",
  ".yml",
  ".yaml",
  ".json",
  ".toml",
  ".md",
  ".mdx",
]);

/** Directories to always skip when walking the file tree. */
const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  ".turbo",
  "__pycache__",
  ".cache",
  "coverage",
  ".output",
  "target",
  "vendor",
]);

// ─── Types ──────────────────────────────────────────────────────────────────

export interface CodebaseSnippetOptions {
  workspaceId: string;
  projectId?: string;
  keywords: string[];
  sandboxPath?: string;
  tokenBudget: number;
  config?: Partial<PipelineConfig>;
}

interface ScoredFile {
  relativePath: string;
  absolutePath: string;
  score: number;
}

interface SymbolMatch {
  filePath: string;
  relativePath: string;
  symbolName: string;
  startLine: number;
  endLine: number;
  content: string;
}

// ─── Token helpers ──────────────────────────────────────────────────────────

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN);
}

/**
 * Truncate `text` to at most `maxTokens` tokens, cutting at the last
 * complete line boundary that fits.
 */
export function truncateAtLineBoundary(
  text: string,
  maxTokens: number,
): string {
  const maxChars = maxTokens * CHARS_PER_TOKEN;
  if (text.length <= maxChars) return text;

  // Walk backward to the last newline within budget
  const slice = text.slice(0, maxChars);
  const lastNewline = slice.lastIndexOf("\n");
  if (lastNewline > 0) {
    return slice.slice(0, lastNewline) + "\n// ... truncated";
  }
  return slice + "\n// ... truncated";
}

// ─── File tree walker ───────────────────────────────────────────────────────

/**
 * Recursively collect source files under `root`, respecting IGNORED_DIRS
 * and CODE_EXTENSIONS.
 */
export async function walkSourceFiles(
  root: string,
): Promise<{ relativePath: string; absolutePath: string }[]> {
  const results: { relativePath: string; absolutePath: string }[] = [];

  async function walk(dir: string) {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return; // permission error or non-existent — skip
    }

    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name)) {
          await walk(path.join(dir, entry.name));
        }
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (CODE_EXTENSIONS.has(ext)) {
          const abs = path.join(dir, entry.name);
          results.push({
            absolutePath: abs,
            relativePath: path.relative(root, abs),
          });
        }
      }
    }
  }

  await walk(root);
  return results;
}

// ─── Keyword scoring ────────────────────────────────────────────────────────

/**
 * Score a file path against a set of keywords.
 * Higher = more relevant.
 */
export function scoreFileByKeywords(
  relativePath: string,
  keywords: string[],
): number {
  const lower = relativePath.toLowerCase();
  let score = 0;
  for (const kw of keywords) {
    const kwLower = kw.toLowerCase();
    // Exact filename match is most valuable
    const basename = path.basename(lower, path.extname(lower));
    if (basename === kwLower) {
      score += 10;
    } else if (basename.includes(kwLower)) {
      score += 5;
    } else if (lower.includes(kwLower)) {
      score += 2;
    }
  }
  return score;
}

// ─── Symbol extraction ──────────────────────────────────────────────────────

/** Regex patterns to find function/class/interface/type definitions. */
const SYMBOL_PATTERNS: RegExp[] = [
  // TypeScript / JavaScript
  /^(?:export\s+)?(?:async\s+)?function\s+(\w+)/,
  /^(?:export\s+)?class\s+(\w+)/,
  /^(?:export\s+)?interface\s+(\w+)/,
  /^(?:export\s+)?type\s+(\w+)\s*=/,
  /^(?:export\s+)?(?:const|let|var)\s+(\w+)\s*=/,
  // Python
  /^(?:async\s+)?def\s+(\w+)/,
  /^class\s+(\w+)/,
  // Go
  /^func\s+(?:\([^)]+\)\s+)?(\w+)/,
  /^type\s+(\w+)\s+struct/,
  // Rust
  /^(?:pub\s+)?fn\s+(\w+)/,
  /^(?:pub\s+)?struct\s+(\w+)/,
  /^(?:pub\s+)?enum\s+(\w+)/,
];

/**
 * Find the end of a block that starts at `startLine` in `lines`.
 * Uses brace tracking for brace-delimited languages (JS/TS/Go/Rust/Java)
 * and indentation tracking for indent-delimited languages (Python).
 */
function findBlockEnd(lines: string[], startLine: number): number {
  // Check if this block uses braces
  let braceDepth = 0;
  let foundOpen = false;

  for (let i = startLine; i < lines.length; i++) {
    const line = lines[i]!;
    for (const ch of line) {
      if (ch === "{") {
        braceDepth++;
        foundOpen = true;
      } else if (ch === "}") {
        braceDepth--;
      }
    }
    if (foundOpen && braceDepth <= 0) {
      return i;
    }
  }

  // No brace block found — use indentation tracking (Python-style)
  // The block ends when we encounter a non-empty line at the same or
  // lesser indentation as the definition line.
  const defLine = lines[startLine]!;
  const defIndent = defLine.length - defLine.trimStart().length;

  for (let i = startLine + 1; i < lines.length; i++) {
    const line = lines[i]!;
    if (line.trim() === "") continue; // skip blank lines
    const indent = line.length - line.trimStart().length;
    if (indent <= defIndent) {
      // This line is at the same or outer level — block ended on previous line
      return i - 1;
    }
  }

  // Reached end of file
  return lines.length - 1;
}

/**
 * Extract symbol definitions from a file's content. Returns symbol name,
 * start/end line, and the content of the definition.
 */
export function extractSymbols(
  content: string,
  filePath: string,
  relativePath: string,
): SymbolMatch[] {
  const lines = content.split("\n");
  const symbols: SymbolMatch[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    for (const pattern of SYMBOL_PATTERNS) {
      const match = pattern.exec(line);
      if (match && match[1]) {
        const symbolName = match[1];
        const key = `${relativePath}:${symbolName}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const endLine = findBlockEnd(lines, i);
        const block = lines.slice(i, endLine + 1).join("\n");

        symbols.push({
          filePath,
          relativePath,
          symbolName,
          startLine: i + 1, // 1-indexed
          endLine: endLine + 1,
          content: block,
        });
        // Skip past this block to avoid nested matches
        i = endLine;
        break;
      }
    }
  }

  return symbols;
}

// ─── Git diff ───────────────────────────────────────────────────────────────

/**
 * Get recent git diff (uncommitted changes + last few commits) for the repo
 * at `repoPath`. Returns the raw diff string, capped to MAX_DIFF_LINES.
 */
export async function getRecentDiff(repoPath: string): Promise<string> {
  const parts: string[] = [];

  // Uncommitted changes (staged + unstaged)
  try {
    const { stdout } = await execFileAsync("git", ["diff", "HEAD"], {
      cwd: repoPath,
      maxBuffer: 1024 * 1024,
      timeout: 10_000,
    });
    if (stdout.trim()) {
      parts.push("// === Uncommitted changes ===\n" + stdout.trim());
    }
  } catch {
    // Not a git repo or git not available — that's fine
  }

  // Last 3 commits diff
  try {
    const { stdout } = await execFileAsync(
      "git",
      ["log", "-3", "--patch", "--no-merges", "--format=// commit %h %s"],
      {
        cwd: repoPath,
        maxBuffer: 1024 * 1024,
        timeout: 10_000,
      },
    );
    if (stdout.trim()) {
      parts.push(stdout.trim());
    }
  } catch {
    // ignore
  }

  const combined = parts.join("\n\n");
  const lines = combined.split("\n");
  if (lines.length > MAX_DIFF_LINES) {
    return (
      lines.slice(0, MAX_DIFF_LINES).join("\n") +
      `\n// ... diff truncated (${lines.length - MAX_DIFF_LINES} lines omitted)`
    );
  }
  return combined;
}

// ─── Fragment builder ───────────────────────────────────────────────────────

function makeFragment(
  content: string,
  metadata: Record<string, unknown>,
  relevanceScore: number,
): ContextFragment {
  return {
    id: randomUUID(),
    source: "codebase_snippets",
    content,
    tokenCount: estimateTokens(content),
    relevanceScore,
    metadata,
  };
}

// ─── Main entry point ───────────────────────────────────────────────────────

/**
 * Search the project codebase for relevant files, extract symbol definitions,
 * gather recent diffs, and return ContextFragment[] within the token budget.
 *
 * If `sandboxPath` is not provided, returns an empty array (graceful degradation).
 */
export async function injectCodebaseSnippets(
  options: CodebaseSnippetOptions,
): Promise<ContextFragment[]> {
  const { keywords, sandboxPath, tokenBudget } = options;

  // Graceful degradation: no sandbox path = no codebase fragments
  if (!sandboxPath) return [];
  if (keywords.length === 0) return [];
  if (tokenBudget <= 0) return [];

  // Verify sandboxPath exists
  try {
    await fs.access(sandboxPath);
  } catch {
    return [];
  }

  const fragments: ContextFragment[] = [];
  let remainingTokens = tokenBudget;

  // ── Step 1: Walk the file tree and score files by keyword relevance ──

  const allFiles = await walkSourceFiles(sandboxPath);
  const scored: ScoredFile[] = allFiles
    .map((f) => ({
      ...f,
      score: scoreFileByKeywords(f.relativePath, keywords),
    }))
    .filter((f) => f.score > 0)
    .sort((a, b) => b.score - a.score);

  // ── Step 2: Budget allocation ──
  // Reserve 25% for diffs, 75% for file content + symbols
  const diffBudget = Math.floor(tokenBudget * 0.25);
  const fileBudget = tokenBudget - diffBudget;
  remainingTokens = fileBudget;

  // ── Step 3: Extract symbols from top-scoring files ──

  const keywordLower = keywords.map((k) => k.toLowerCase());

  for (const file of scored) {
    if (remainingTokens <= 0) break;

    // Read file content
    let content: string;
    try {
      const stat = await fs.stat(file.absolutePath);
      if (stat.size > MAX_FILE_SIZE_BYTES) continue;
      content = await fs.readFile(file.absolutePath, "utf-8");
    } catch {
      continue;
    }

    // Extract symbols and filter to those matching keywords
    const symbols = extractSymbols(
      content,
      file.absolutePath,
      file.relativePath,
    );

    const matchingSymbols = symbols.filter((s) =>
      keywordLower.some((kw) => s.symbolName.toLowerCase().includes(kw)),
    );

    if (matchingSymbols.length > 0) {
      // Add individual symbol fragments
      for (const sym of matchingSymbols) {
        if (remainingTokens <= 0) break;

        const truncated = truncateAtLineBoundary(sym.content, remainingTokens);
        const fragment = makeFragment(
          `// ${sym.relativePath}:${sym.startLine}-${sym.endLine}\n${truncated}`,
          {
            type: "symbol",
            filePath: sym.relativePath,
            symbolName: sym.symbolName,
            startLine: sym.startLine,
            endLine: sym.endLine,
          },
          Math.min(1.0, file.score / 10),
        );
        fragments.push(fragment);
        remainingTokens -= fragment.tokenCount;
      }
    } else {
      // No matching symbols — include file excerpt (imports + first relevant section)
      const truncated = truncateAtLineBoundary(content, remainingTokens);
      const fragment = makeFragment(
        `// ${file.relativePath}\n${truncated}`,
        {
          type: "file_excerpt",
          filePath: file.relativePath,
        },
        Math.min(0.8, file.score / 15),
      );
      fragments.push(fragment);
      remainingTokens -= fragment.tokenCount;
    }
  }

  // ── Step 4: Inject recent git diff ──

  remainingTokens = diffBudget;
  const diff = await getRecentDiff(sandboxPath);

  if (diff && remainingTokens > 0) {
    const truncatedDiff = truncateAtLineBoundary(diff, remainingTokens);
    if (truncatedDiff.trim()) {
      const fragment = makeFragment(truncatedDiff, { type: "git_diff" }, 0.6);
      fragments.push(fragment);
    }
  }

  return fragments;
}
