import { useEffect, useRef, useState } from "react";
import mermaid from "mermaid";

mermaid.initialize({
  startOnLoad: false,
  theme: "dark",
  themeVariables: {
    darkMode: true,
    background: "#282728",
    primaryColor: "#1c767a",
    primaryTextColor: "#f6f6f4",
    primaryBorderColor: "#404040",
    lineColor: "#606060",
    secondaryColor: "#333233",
    tertiaryColor: "#3a393a",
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
      <div className={`flex items-center justify-center text-sm text-cream-500 ${className}`}>
        No diagram content
      </div>
    );
  }

  if (error) {
    return (
      <div className={`flex flex-col gap-2 p-4 ${className}`}>
        <div ref={containerRef} className="hidden" />
        <div className="rounded-lg border border-fennec-red-900/50 bg-fennec-red-900/10 px-3 py-2 text-sm text-fennec-red-400">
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
