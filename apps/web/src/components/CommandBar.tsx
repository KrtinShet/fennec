import { useEffect, useRef } from "react";
import { useCommandBar, type CommandResult, type CommandType } from "../hooks/useCommandBar.js";
import type { View } from "./Sidebar.js";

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
          ? "bg-zinc-700/60 text-zinc-100"
          : "text-zinc-300 hover:bg-zinc-800/60"
      }`}
    >
      <span className={isSelected ? "text-amber-400" : "text-zinc-500"}>
        <CommandIcon type={result.type} />
      </span>
      <span className="min-w-0 flex-1 truncate text-sm">{result.label}</span>
      {result.description && (
        <span className="shrink-0 text-xs text-zinc-500">{result.description}</span>
      )}
    </button>
  );
}

interface CommandBarProps {
  onNavigate: (view: View) => void;
}

export function CommandBar({ onNavigate }: CommandBarProps) {
  const {
    open,
    setOpen,
    input,
    setInput,
    results,
    selectedIndex,
    inputRef,
    handleKeyDown,
  } = useCommandBar(onNavigate);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[20vh]"
      onClick={() => setOpen(false)}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      {/* Command bar panel */}
      <div
        className="relative w-full max-w-lg overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Input */}
        <div className="flex items-center gap-3 border-b border-zinc-800 px-4">
          <svg className="h-4 w-4 shrink-0 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a command or search..."
            className="h-12 flex-1 bg-transparent text-sm text-zinc-100 placeholder-zinc-500 outline-none"
          />
          <kbd className="hidden shrink-0 rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-500 sm:inline-block">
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
          <div className="px-4 py-8 text-center text-sm text-zinc-500">
            No results found
          </div>
        )}

        {/* Hints */}
        {!input.trim() && results.length === 0 && (
          <div className="px-4 py-4 text-xs text-zinc-600">
            <p className="mb-1.5 font-medium text-zinc-500">Commands</p>
            <div className="space-y-1">
              <p><span className="text-zinc-400">create task:</span> title — Create a new task</p>
              <p><span className="text-zinc-400">go to</span> view — Navigate to a view</p>
              <p><span className="text-zinc-400">execute</span> taskId — Execute a task</p>
              <p><span className="text-zinc-400">kill</span> sessionId — Kill an agent</p>
              <p className="text-zinc-600">Or just type to search tasks and projects</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
