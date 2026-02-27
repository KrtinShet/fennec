"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePanelState } from "@/hooks/use-panel";

interface MermaidBlockProps {
  chart: string;
}

export function MermaidBlock({ chart }: MermaidBlockProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const uniqueId = useId().replace(/:/g, "-");
  const { openPanel } = usePanelState();

  useEffect(() => {
    let cancelled = false;

    async function render() {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "dark",
          themeVariables: {
            primaryColor: "#1c767a",
            primaryTextColor: "#f6f6f4",
            primaryBorderColor: "#3d3c3d",
            lineColor: "#8a8a82",
            secondaryColor: "#302f30",
            tertiaryColor: "#282728",
          },
        });

        const { svg: renderedSvg } = await mermaid.render(`mermaid-${uniqueId}`, chart);
        if (!cancelled) {
          setSvg(renderedSvg);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to render diagram");
          setSvg(null);
        }
      }
    }

    void render();
    return () => { cancelled = true; };
  }, [chart, uniqueId]);

  function handleOpenInPanel() {
    openPanel("artifact", {
      content: chart,
      type: "mermaid",
      panelTitle: "Diagram",
    });
  }

  if (error) {
    return (
      <div className="my-2 rounded-lg border border-fennec-red-700/30 bg-fennec-red-900/20 p-3">
        <span className="text-[10px] font-medium text-fennec-red-300">Diagram Error</span>
        <pre className="mt-1 text-xs text-fennec-red-400/80 whitespace-pre-wrap">{error}</pre>
      </div>
    );
  }

  if (!svg) {
    return (
      <div className="my-2 flex items-center justify-center rounded-lg border border-charcoal-50/20 bg-charcoal-300 py-8">
        <span className="text-xs text-cream-500 animate-pulse-dot">Rendering diagram...</span>
      </div>
    );
  }

  return (
    <div className="my-2 group/mermaid relative">
      <div
        ref={containerRef}
        className="overflow-x-auto rounded-lg border border-charcoal-50/20 bg-charcoal-300 p-4"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <button
        onClick={handleOpenInPanel}
        className="absolute top-2 right-2 flex items-center gap-1 rounded-md bg-charcoal-400/90 px-2 py-1 text-[10px] text-cream-500 opacity-0 transition-opacity hover:text-cream-200 group-hover/mermaid:opacity-100 border border-charcoal-50/30"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" />
          <path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5" />
        </svg>
        Open in panel
      </button>
    </div>
  );
}
