"use client";

import { ToolCallCard } from "./tool-call-card";
import { CodeBlock } from "../code-block";

interface ReadToolProps {
  input: Record<string, unknown>;
  output?: string;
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

export function ReadTool({ input, output, defaultOpen = false }: ReadToolProps) {
  const filePath = (input["file_path"] ?? input["filePath"] ?? "") as string;
  const lang = getLanguageFromPath(filePath);

  const icon = (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
      <polyline points="10 9 9 9 8 9" />
    </svg>
  );

  const summary = (
    <span className="font-mono truncate">{filePath || "file"}</span>
  );

  return (
    <ToolCallCard toolName="Read" summary={summary} icon={icon} defaultOpen={defaultOpen}>
      <div className="max-h-80 overflow-auto">
        {output ? (
          <CodeBlock code={output} language={lang} />
        ) : (
          <div className="p-3 text-xs text-text-muted/50 italic">No content</div>
        )}
      </div>
    </ToolCallCard>
  );
}
