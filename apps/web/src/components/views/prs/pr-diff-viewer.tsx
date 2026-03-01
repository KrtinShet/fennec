"use client";

interface DiffFile {
  header: string;
  hunks: DiffHunk[];
}

interface DiffHunk {
  header: string;
  lines: DiffLine[];
}

interface DiffLine {
  type: "add" | "remove" | "context" | "header";
  content: string;
}

function parseDiff(raw: string): DiffFile[] {
  const files: DiffFile[] = [];
  const lines = raw.split("\n");
  let currentFile: DiffFile | null = null;
  let currentHunk: DiffHunk | null = null;

  for (const line of lines) {
    if (line.startsWith("diff --git")) {
      if (currentFile) files.push(currentFile);
      currentFile = { header: line, hunks: [] };
      currentHunk = null;
    } else if (line.startsWith("@@")) {
      currentHunk = { header: line, lines: [] };
      currentFile?.hunks.push(currentHunk);
    } else if (currentHunk) {
      if (line.startsWith("+")) {
        currentHunk.lines.push({ type: "add", content: line });
      } else if (line.startsWith("-")) {
        currentHunk.lines.push({ type: "remove", content: line });
      } else {
        currentHunk.lines.push({ type: "context", content: line });
      }
    }
    // Skip index, ---, +++ lines (part of file header)
  }

  if (currentFile) files.push(currentFile);
  return files;
}

function extractFileName(header: string): string {
  // "diff --git a/src/foo.ts b/src/foo.ts" -> "src/foo.ts"
  const match = header.match(/b\/(.+)$/);
  return match?.[1] ?? header;
}

interface PRDiffViewerProps {
  diff: string;
}

export function PRDiffViewer({ diff }: PRDiffViewerProps) {
  const files = parseDiff(diff);

  if (files.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-text-muted">
        No diff content available
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {files.map((file, fi) => (
        <div key={fi} className="overflow-hidden rounded-lg border border-border-default">
          {/* File header */}
          <div className="border-b border-border-default bg-bg-surface px-4 py-2">
            <span className="font-mono text-xs font-semibold text-text-primary">
              {extractFileName(file.header)}
            </span>
          </div>

          {/* Hunks */}
          <div className="overflow-x-auto bg-bg-surface">
            <pre className="text-xs leading-5">
              {file.hunks.map((hunk, hi) => (
                <div key={hi}>
                  {/* Hunk header */}
                  <div className="bg-bg-surface/50 px-4 py-0.5 text-teal-400/70 select-none">
                    {hunk.header}
                  </div>
                  {/* Lines */}
                  {hunk.lines.map((line, li) => {
                    let bg = "";
                    let textColor = "text-text-secondary";
                    if (line.type === "add") {
                      bg = "bg-teal-900/20";
                      textColor = "text-teal-300";
                    } else if (line.type === "remove") {
                      bg = "bg-fennec-red-900/20";
                      textColor = "text-fennec-red-300";
                    }
                    return (
                      <div
                        key={li}
                        className={`px-4 ${bg} ${textColor}`}
                      >
                        {line.content}
                      </div>
                    );
                  })}
                </div>
              ))}
            </pre>
          </div>
        </div>
      ))}
    </div>
  );
}
