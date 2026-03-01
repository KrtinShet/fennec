"use client";

import { ToolCallCard } from "./tool-call-card";

interface EditToolProps {
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  defaultOpen?: boolean;
}

function parseEditInput(input: Record<string, unknown>) {
  const filePath = (input["file_path"] ?? input["filePath"] ?? "") as string;
  const oldStr = (input["old_string"] ?? input["oldString"] ?? "") as string;
  const newStr = (input["new_string"] ?? input["newString"] ?? "") as string;
  return { filePath, oldStr, newStr };
}

function countLines(str: string): number {
  if (!str) return 0;
  return str.split("\n").length;
}

export function EditTool({ input, defaultOpen = false }: EditToolProps) {
  const { filePath, oldStr, newStr } = parseEditInput(input);
  const removals = countLines(oldStr);
  const additions = countLines(newStr);

  const icon = (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );

  const summary = (
    <span className="flex items-center gap-2">
      <span className="font-mono truncate">{filePath || "file"}</span>
      {(additions > 0 || removals > 0) && (
        <span className="flex items-center gap-1.5 shrink-0">
          {additions > 0 && <span className="text-green-400 text-[10px]">+{additions}</span>}
          {removals > 0 && <span className="text-fennec-red-400 text-[10px]">-{removals}</span>}
        </span>
      )}
    </span>
  );

  return (
    <ToolCallCard toolName="Edit" summary={summary} icon={icon} defaultOpen={defaultOpen}>
      <div className="max-h-80 overflow-auto p-3 font-mono text-xs">
        {oldStr && (
          <div className="mb-2">
            {oldStr.split("\n").map((line, i) => (
              <div key={`old-${i}`} className="flex">
                <span className="mr-3 inline-block w-5 select-none text-right text-fennec-red-400/50">{i + 1}</span>
                <span className="text-fennec-red-300/80 bg-fennec-red-900/15 px-1 flex-1 whitespace-pre-wrap">- {line}</span>
              </div>
            ))}
          </div>
        )}
        {newStr && (
          <div>
            {newStr.split("\n").map((line, i) => (
              <div key={`new-${i}`} className="flex">
                <span className="mr-3 inline-block w-5 select-none text-right text-green-400/50">{i + 1}</span>
                <span className="text-green-300/80 bg-green-900/15 px-1 flex-1 whitespace-pre-wrap">+ {line}</span>
              </div>
            ))}
          </div>
        )}
        {!oldStr && !newStr && (
          <span className="text-text-muted">No diff available</span>
        )}
      </div>
    </ToolCallCard>
  );
}
