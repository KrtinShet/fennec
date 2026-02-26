import { useEffect, useRef, useState } from "react";
import mermaid from "mermaid";

mermaid.initialize({
  startOnLoad: false,
  theme: "dark",
  themeVariables: {
    darkMode: true,
    background: "#18181b",
    primaryColor: "#f59e0b",
    primaryTextColor: "#fafafa",
    primaryBorderColor: "#52525b",
    lineColor: "#71717a",
    secondaryColor: "#27272a",
    tertiaryColor: "#3f3f46",
    fontFamily: "ui-monospace, monospace",
  },
});

interface MermaidRendererProps {
  content: string;
  className?: string;
}

let renderCounter = 0;

export function MermaidRenderer({ content, className = "" }: MermaidRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !content.trim()) {
      return;
    }

    let cancelled = false;
    const id = `mermaid-${++renderCounter}`;

    async function render() {
      try {
        const { svg } = await mermaid.render(id, content.trim());
        if (!cancelled && container) {
          container.innerHTML = svg;
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to render diagram");
          if (container) {
            container.innerHTML = "";
          }
        }
        // Clean up any leftover temp element mermaid may have created
        document.getElementById(`d${id}`)?.remove();
      }
    }

    void render();

    return () => {
      cancelled = true;
    };
  }, [content]);

  if (!content.trim()) {
    return (
      <div className={`flex items-center justify-center text-sm text-zinc-500 ${className}`}>
        No diagram content
      </div>
    );
  }

  if (error) {
    return (
      <div className={`flex flex-col gap-2 p-4 ${className}`}>
        <div ref={containerRef} className="hidden" />
        <div className="rounded border border-red-900/50 bg-red-950/30 px-3 py-2 text-sm text-red-400">
          <span className="font-medium">Syntax error: </span>
          {error}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`flex items-center justify-center overflow-auto p-4 [&_svg]:max-w-full ${className}`}
    />
  );
}
