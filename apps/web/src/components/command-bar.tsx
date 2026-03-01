"use client";

import { useEffect, useRef } from "react";
import { useCommandBar, type CommandResult, type CommandType } from "@/hooks/use-command-bar";

function CommandIcon({ type }: { type: CommandType }) {
  switch (type) {
    case "search":
      return (
        <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
        </svg>
      );
    case "navigate":
      return (
        <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
        </svg>
      );
    case "create-task":
      return (
        <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
        </svg>
      );
    case "execute-task":
    case "kill-agent":
      return (
        <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="m6.75 7.5 3 2.25-3 2.25m4.5 0h3m-9 8.25h13.5A2.25 2.25 0 0 0 21 18V6a2.25 2.25 0 0 0-2.25-2.25H5.25A2.25 2.25 0 0 0 3 6v12a2.25 2.25 0 0 0 2.25 2.25Z" />
        </svg>
      );
    case "knowledge":
      return (
        <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" />
        </svg>
      );
  }
}

function ResultItem({
  result,
  isSelected,
  onSelect,
}: {
  result: CommandResult;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isSelected) {
      ref.current?.scrollIntoView({ block: "nearest" });
    }
  }, [isSelected]);

  return (
    <button
      ref={ref}
      onClick={onSelect}
      className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors ${
        isSelected
          ? "bg-bg-elevated text-text-primary"
          : "text-text-secondary hover:bg-bg-surface"
      }`}
    >
      <span className={isSelected ? "text-fennec-red-400" : "text-text-muted"}>
        <CommandIcon type={result.type} />
      </span>
      <span className="min-w-0 flex-1 truncate text-sm">{result.label}</span>
      {result.description && (
        <span className="shrink-0 text-xs text-text-muted">{result.description}</span>
      )}
    </button>
  );
}

export function CommandBar() {
  const {
    open,
    setOpen,
    input,
    setInput,
    results,
    selectedIndex,
    inputRef,
    handleKeyDown,
  } = useCommandBar();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[20vh]"
      onClick={() => setOpen(false)}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      {/* Command bar panel */}
      <div
        className="glass relative w-full max-w-lg overflow-hidden rounded-xl shadow-2xl shadow-black/40 animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Input */}
        <div className="flex items-center gap-3 border-b border-border-default px-4">
          <svg className="h-4 w-4 shrink-0 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a command or search..."
            className="h-12 flex-1 bg-transparent text-sm text-text-primary placeholder-text-muted/50 outline-none"
          />
          <kbd className="hidden shrink-0 rounded border border-border-default bg-bg-elevated px-1.5 py-0.5 text-[10px] text-text-muted sm:inline-block">
            ESC
          </kbd>
        </div>

        {/* Results */}
        {results.length > 0 && (
          <div className="max-h-72 overflow-y-auto py-1">
            {results.map((result, i) => (
              <ResultItem
                key={result.id}
                result={result}
                isSelected={i === selectedIndex}
                onSelect={result.action}
              />
            ))}
          </div>
        )}

        {/* Empty state */}
        {input.trim() && results.length === 0 && (
          <div className="px-4 py-8 text-center text-sm text-text-muted">
            No results found
          </div>
        )}

        {/* Hints */}
        {!input.trim() && results.length === 0 && (
          <div className="px-4 py-4 text-xs text-text-muted/60">
            <p className="mb-1.5 font-medium text-text-secondary">Commands</p>
            <div className="space-y-1">
              <p><span className="text-text-secondary">create task:</span> title &mdash; Create a new task</p>
              <p><span className="text-text-secondary">go to</span> view &mdash; Navigate to a view</p>
              <p><span className="text-text-secondary">execute</span> taskId &mdash; Execute a task</p>
              <p><span className="text-text-secondary">kill</span> sessionId &mdash; Kill an agent</p>
              <p className="text-text-muted/40 mt-2">Or type to search tasks, projects, and knowledge</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
