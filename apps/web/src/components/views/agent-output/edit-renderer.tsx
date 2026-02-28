"use client";

import type { ParsedMessage } from "@/lib/types.js";

interface EditRendererProps {
  message: ParsedMessage;
}

export function EditRenderer({ message }: EditRendererProps) {
  const filePath = message.filePath ?? (message.toolInput?.["file_path"] as string | undefined) ?? "unknown";

  if (message.type === "tool_use") {
    const oldString = (message.toolInput?.["old_string"] as string | undefined) ?? "";
    const newString = (message.toolInput?.["new_string"] as string | undefined) ?? "";

    return (
      <div className="rounded-lg border border-charcoal-50/20 overflow-hidden">
        {/* File path header */}
        <div className="flex items-center gap-2 bg-charcoal-50/10 px-3 py-1.5">
          <svg className="h-3.5 w-3.5 shrink-0 text-teal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
          </svg>
          <span className="truncate font-mono text-[11px] text-cream-400">{filePath}</span>
        </div>

        {/* Diff view */}
        <div className="divide-y divide-charcoal-50/15">
          {oldString && (
            <pre className="max-h-[150px] overflow-auto bg-fennec-red-900/10 px-3 py-2 font-mono text-[11px] leading-[1.6]">
              {oldString.split("\n").map((line, i) => (
                <div key={i} className="text-fennec-red-300/80">
                  <span className="mr-2 select-none text-fennec-red-500/40">-</span>
                  <span className="whitespace-pre-wrap break-all">{line}</span>
                </div>
              ))}
            </pre>
          )}
          {newString && (
            <pre className="max-h-[150px] overflow-auto bg-teal-900/10 px-3 py-2 font-mono text-[11px] leading-[1.6]">
              {newString.split("\n").map((line, i) => (
                <div key={i} className="text-teal-300/80">
                  <span className="mr-2 select-none text-teal-500/40">+</span>
                  <span className="whitespace-pre-wrap break-all">{line}</span>
                </div>
              ))}
            </pre>
          )}
        </div>
      </div>
    );
  }

  // tool_result: show success/failure
  const isError = message.content.toLowerCase().includes("error") || message.content.toLowerCase().includes("failed");
  return (
    <div className={`rounded-lg border px-3 py-2 font-mono text-[11px] ${
      isError
        ? "border-fennec-red-700/30 bg-fennec-red-900/10 text-fennec-red-300"
        : "border-teal-700/30 bg-teal-900/10 text-teal-300"
    }`}>
      {isError ? "Edit failed" : "Edit applied"}
      {isError && (
        <pre className="mt-1 max-h-[100px] overflow-auto whitespace-pre-wrap text-fennec-red-400/70">
          {message.content.slice(0, 500)}
        </pre>
      )}
    </div>
  );
}
