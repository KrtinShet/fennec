"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";

const MermaidRenderer = dynamic(
  () => import("./mermaid-renderer").then(m => ({ default: m.MermaidRenderer })),
  { ssr: false, loading: () => <div className="flex items-center justify-center py-8"><span className="text-xs text-cream-500 animate-pulse-dot">Loading preview...</span></div> },
);

interface DiagramEditorProps {
  initialContent: string;
  onChange: (content: string) => void;
}

export function DiagramEditor({ initialContent, onChange }: DiagramEditorProps) {
  const [code, setCode] = useState(initialContent);
  const [previewCode, setPreviewCode] = useState(initialContent);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    }, 500);
  }, [onChange]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  return (
    <div className="flex flex-col gap-3 h-full">
      {/* Editor */}
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between px-1 pb-1">
          <span className="text-[10px] font-medium uppercase tracking-wider text-cream-500">Source</span>
        </div>
        <textarea
          value={code}
          onChange={(e) => handleChange(e.target.value)}
          className="flex-1 min-h-[150px] w-full resize-none rounded-lg border border-charcoal-50/20 bg-charcoal-500 p-3 font-mono text-xs text-cream-200 placeholder:text-cream-500/50 focus:border-teal-500/40 focus:outline-none transition-colors"
          placeholder="Enter mermaid diagram code..."
          spellCheck={false}
        />
      </div>

      {/* Preview */}
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between px-1 pb-1">
          <span className="text-[10px] font-medium uppercase tracking-wider text-cream-500">Preview</span>
        </div>
        <div className="flex-1 overflow-auto rounded-lg border border-charcoal-50/20 bg-charcoal-400 p-2">
          <MermaidRenderer chart={previewCode} />
        </div>
      </div>
    </div>
  );
}
