import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import type { ContextChunk, ContextSource, TaskContext } from "../types.js";
import { createChunk } from "./base.js";

/**
 * Default patterns to ignore when scanning codebase.
 */
const IGNORE_PATTERNS = new Set([
  "node_modules",
  ".git",
  "dist",
  ".next",
  ".turbo",
  "coverage",
  ".cache",
  "__pycache__",
  ".venv",
  "venv",
  "build",
  ".DS_Store",
]);

/**
 * Maximum file size to read (256KB).
 */
const MAX_FILE_SIZE = 256 * 1024;

/**
 * Maximum depth for directory tree.
 */
const MAX_TREE_DEPTH = 4;

/**
 * Maximum number of files to include in scope.
 */
const MAX_SCOPED_FILES = 20;

/**
 * Build a directory tree string representation.
 */
async function buildDirectoryTree(
  dirPath: string,
  prefix: string,
  depth: number,
): Promise<string> {
  if (depth > MAX_TREE_DEPTH) return "";

  const entries = await readdir(dirPath, { withFileTypes: true });
  const filtered = entries.filter((e) => !IGNORE_PATTERNS.has(e.name));
  filtered.sort((a, b) => {
    // Directories first, then files
    if (a.isDirectory() && !b.isDirectory()) return -1;
    if (!a.isDirectory() && b.isDirectory()) return 1;
    return a.name.localeCompare(b.name);
  });

  const lines: string[] = [];
  for (let i = 0; i < filtered.length; i++) {
    const entry = filtered[i];
    if (!entry) continue;
    const isLast = i === filtered.length - 1;
    const connector = isLast ? "└── " : "├── ";
    const childPrefix = isLast ? "    " : "│   ";

    if (entry.isDirectory()) {
      lines.push(`${prefix}${connector}${entry.name}/`);
      const subtree = await buildDirectoryTree(
        join(dirPath, entry.name),
        prefix + childPrefix,
        depth + 1,
      );
      if (subtree) lines.push(subtree);
    } else {
      lines.push(`${prefix}${connector}${entry.name}`);
    }
  }

  return lines.join("\n");
}

/**
 * Read a file safely, returning null if it exceeds size limit or cannot be read.
 */
async function readFileSafe(filePath: string): Promise<string | null> {
  try {
    const content = await readFile(filePath, "utf-8");
    if (content.length > MAX_FILE_SIZE) return null;
    return content;
  } catch {
    return null;
  }
}

/**
 * Extract import paths from TypeScript/JavaScript source.
 */
export function extractImports(content: string): string[] {
  const imports: string[] = [];
  // Match: import ... from "..." or import ... from '...'
  const importRegex = /(?:import|from)\s+['"]([^'"]+)['"]/g;
  let match: RegExpExecArray | null;
  while ((match = importRegex.exec(content)) !== null) {
    const importPath = match[1];
    if (importPath && !importPath.startsWith("node:") && !importPath.includes("node_modules")) {
      imports.push(importPath);
    }
  }
  return imports;
}

/**
 * Codebase source -- reads file contents, directory structure, and import graphs.
 */
export function createCodebaseSource(): ContextSource {
  return {
    name: "codebase",

    async gather(task: TaskContext): Promise<ContextChunk[]> {
      const chunks: ContextChunk[] = [];

      // 1. Directory tree
      try {
        const tree = await buildDirectoryTree(task.projectPath, "", 0);
        if (tree) {
          chunks.push(
            createChunk("codebase", `# Directory Structure\n\n\`\`\`\n${tree}\n\`\`\``, {
              type: "directory-tree",
            }),
          );
        }
      } catch {
        // Skip tree if project path is inaccessible
      }

      // 2. Read CLAUDE.md if present
      const claudeMd = await readFileSafe(join(task.projectPath, "CLAUDE.md"));
      if (claudeMd) {
        chunks.push(
          createChunk("codebase", `# Project Instructions (CLAUDE.md)\n\n${claudeMd}`, {
            type: "claude-md",
          }),
        );
      }

      // 3. Read files within fileScope
      if (task.fileScope && task.fileScope.length > 0) {
        const filesToRead = task.fileScope.slice(0, MAX_SCOPED_FILES);
        for (const filePath of filesToRead) {
          const fullPath = filePath.startsWith("/")
            ? filePath
            : join(task.projectPath, filePath);
          const content = await readFileSafe(fullPath);
          if (content) {
            const relPath = relative(task.projectPath, fullPath);
            chunks.push(
              createChunk(
                "codebase",
                `# File: ${relPath}\n\n\`\`\`\n${content}\n\`\`\``,
                { type: "file-content", path: relPath },
              ),
            );

            // 4. Parse imports to find related files
            const imports = extractImports(content);
            for (const imp of imports.slice(0, 5)) {
              // Resolve relative imports
              if (imp.startsWith(".")) {
                const importFullPath = join(fullPath, "..", imp);
                // Try with and without .ts extension
                for (const ext of ["", ".ts", ".tsx", ".js", ".jsx"]) {
                  const resolvedPath = importFullPath + ext;
                  const importContent = await readFileSafe(resolvedPath);
                  if (importContent) {
                    const importRelPath = relative(task.projectPath, resolvedPath);
                    // Avoid duplicates
                    if (!filesToRead.includes(importRelPath)) {
                      chunks.push(
                        createChunk(
                          "codebase",
                          `# Related File (import): ${importRelPath}\n\n\`\`\`\n${importContent}\n\`\`\``,
                          { type: "import", path: importRelPath, importedFrom: relPath },
                        ),
                      );
                    }
                    break;
                  }
                }
              }
            }
          }
        }
      }

      return chunks;
    },
  };
}
