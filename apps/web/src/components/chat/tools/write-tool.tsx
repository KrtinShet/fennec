"use client";

import { ToolCallCard } from "./tool-call-card";
import { CodeBlock } from "../code-block";

interface WriteToolProps {
  input: Record<string, unknown>;
  defaultOpen?: boolean;
}

function getLanguageFromPath(filePath: string): string {
  const ext = filePath.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    ts: "typescript",
    tsx: "tsx",
    js: "javascript",
    jsx: "jsx",
    py: "python",
    rs: "rust",
    go: "go",
    json: "json",
    yaml: "yaml",
    yml: "yaml",
    toml: "toml",
    css: "css",
    scss: "css",
    html: "html",
    md: "markdown",
    sql: "sql",
    sh: "bash",
    bash: "bash",
    zsh: "bash",
  };
  return map[ext] ?? "text";
}

export function WriteTool({ input, defaultOpen = false }: WriteToolProps) {
  const filePath = (input["file_path"] ?? input["filePath"] ?? "") as string;
  const content = (input["content"] ?? "") as string;
  const lang = getLanguageFromPath(filePath);

  const icon = (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="12" y1="18" x2="12" y2="12" />
      <line x1="9" y1="15" x2="15" y2="15" />
    </svg>
  );

  const lines = content ? content.split("\n").length : 0;
  const summary = (
    <span className="flex items-center gap-2">
      <span className="font-mono truncate">{filePath || "file"}</span>
      {lines > 0 && <span className="text-green-400 text-[10px] shrink-0">+{lines} lines</span>}
    </span>
  );

  return (
    <ToolCallCard toolName="Write" summary={summary} icon={icon} defaultOpen={defaultOpen}>
      <div className="max-h-80 overflow-auto">
        {content ? (
          <CodeBlock code={content} language={lang} />
        ) : (
          <div className="p-3 text-xs text-text-muted/50 italic">No content</div>
        )}
      </div>
    </ToolCallCard>
  );
}
