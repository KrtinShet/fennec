"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";

const MarkdownRenderer = dynamic(
  () => import("./markdown-renderer").then(m => ({ default: m.MarkdownRenderer })),
  { loading: () => <div className="flex items-center justify-center py-8"><span className="text-xs text-cream-500 animate-pulse-dot">Loading preview...</span></div> },
);

interface MarkdownEditorProps {
  initialContent: string;
  onChange: (content: string) => void;
}

type ToolbarAction = { label: string; icon: string; prefix: string; suffix: string };

const TOOLBAR_ACTIONS: ToolbarAction[] = [
  { label: "Bold", icon: "B", prefix: "**", suffix: "**" },
  { label: "Italic", icon: "I", prefix: "_", suffix: "_" },
  { label: "Heading", icon: "H", prefix: "## ", suffix: "" },
  { label: "Code", icon: "<>", prefix: "`", suffix: "`" },
  { label: "List", icon: "UL", prefix: "- ", suffix: "" },
  { label: "Link", icon: "LN", prefix: "[", suffix: "](url)" },
];

export function MarkdownEditor({ initialContent, onChange }: MarkdownEditorProps) {
  const [code, setCode] = useState(initialContent);
  const [previewCode, setPreviewCode] = useState(initialContent);
  const [mode, setMode] = useState<"edit" | "preview" | "split">("split");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setCode(initialContent);
    setPreviewCode(initialContent);
  }, [initialContent]);

  const handleChange = useCallback((value: string) => {
    setCode(value);
    onChange(value);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setPreviewCode(value);
    }, 300);
  }, [onChange]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  function insertToolbar(action: ToolbarAction) {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = code.slice(start, end);
    const replacement = `${action.prefix}${selected || action.label}${action.suffix}`;
    const newCode = code.slice(0, start) + replacement + code.slice(end);

    handleChange(newCode);
    setTimeout(() => {
      textarea.focus();
      const newCursorPos = start + action.prefix.length + (selected || action.label).length;
      textarea.setSelectionRange(newCursorPos, newCursorPos);
    }, 0);
  }

  return (
    <div className="flex flex-col gap-2 h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-1 border-b border-charcoal-50/15 pb-2">
        {TOOLBAR_ACTIONS.map((action) => (
          <button
            key={action.label}
            onClick={() => insertToolbar(action)}
            title={action.label}
            className="rounded px-1.5 py-0.5 text-[10px] font-mono font-bold text-cream-500 hover:bg-charcoal-50/30 hover:text-cream-200 transition-colors"
          >
            {action.icon}
          </button>
        ))}
        <div className="flex-1" />
        {/* View mode toggle */}
        <div className="flex items-center rounded-md border border-charcoal-50/20 text-[10px]">
          {(["edit", "split", "preview"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-2 py-0.5 capitalize transition-colors ${
                mode === m
                  ? "bg-charcoal-50/40 text-cream-200"
                  : "text-cream-500 hover:text-cream-300"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Editor / Preview */}
      <div className={`flex-1 min-h-0 flex ${mode === "split" ? "gap-3" : ""}`}>
        {(mode === "edit" || mode === "split") && (
          <textarea
            ref={textareaRef}
            value={code}
            onChange={(e) => handleChange(e.target.value)}
            className={`${mode === "split" ? "w-1/2" : "w-full"} min-h-[200px] resize-none rounded-lg border border-charcoal-50/20 bg-charcoal-500 p-3 font-mono text-xs text-cream-200 placeholder:text-cream-500/50 focus:border-teal-500/40 focus:outline-none transition-colors`}
            placeholder="Write markdown..."
            spellCheck={false}
          />
        )}
        {(mode === "preview" || mode === "split") && (
          <div className={`${mode === "split" ? "w-1/2" : "w-full"} overflow-auto rounded-lg border border-charcoal-50/20 bg-charcoal-400 p-3`}>
            <MarkdownRenderer content={previewCode} />
          </div>
        )}
      </div>
    </div>
  );
}
