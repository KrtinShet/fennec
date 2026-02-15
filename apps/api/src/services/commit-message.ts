const FALLBACK_MESSAGE = "chore: apply changes from Fennec agent";

/**
 * Generate a conventional commit message from a diff and context.
 * TODO: Replace with AI-generated message when LLM service is wired up.
 */
export async function generateCommitMessage(
  diff: string,
  context: string,
): Promise<string> {
  try {
    const type = inferCommitType(diff);
    const scope = inferScope(diff);
    const description = inferDescription(diff, context);

    const scopePart = scope ? `(${scope})` : "";
    return `${type}${scopePart}: ${description}`;
  } catch {
    return FALLBACK_MESSAGE;
  }
}

function inferCommitType(diff: string): string {
  if (diff.includes("test") || diff.includes(".test.")) return "test";
  if (diff.includes(".md")) return "docs";
  if (diff.includes("package.json")) return "chore";
  if (diff.includes("fix") || diff.includes("bug")) return "fix";
  return "feat";
}

function inferScope(diff: string): string | null {
  const fileRegex = /^diff --git a\/(.+?) b\//gm;
  const dirs = new Set<string>();
  let match;

  while ((match = fileRegex.exec(diff)) !== null) {
    const parts = match[1].split("/");
    if (parts.length >= 2) {
      // Use the second directory level as scope (e.g., apps/web -> web)
      dirs.add(parts[1]);
    }
  }

  if (dirs.size === 1) return [...dirs][0];
  return null;
}

function inferDescription(diff: string, context: string): string {
  // Use context (thread title) if available
  if (context) {
    return context
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .slice(0, 72);
  }

  // Count files changed for a generic description
  const fileCount = (diff.match(/^diff --git/gm) ?? []).length;
  return `update ${fileCount} file${fileCount === 1 ? "" : "s"}`;
}
