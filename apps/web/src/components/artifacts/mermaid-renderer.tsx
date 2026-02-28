"use client";

import { useEffect, useId, useState } from "react";

interface MermaidRendererProps {
  chart: string;
}

export function MermaidRenderer({ chart }: MermaidRendererProps) {
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const uniqueId = useId().replace(/:/g, "-");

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

        const { svg: renderedSvg } = await mermaid.render(`mermaid-panel-${uniqueId}`, chart);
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

  if (error) {
    return (
      <div className="rounded-lg border border-fennec-red-700/30 bg-fennec-red-900/20 p-4">
        <span className="text-xs font-medium text-fennec-red-300">Diagram Error</span>
        <pre className="mt-2 whitespace-pre-wrap text-xs text-fennec-red-400/80">{error}</pre>
      </div>
    );
  }

  if (!svg) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-charcoal-50/20 bg-charcoal-400 py-16">
        <span className="text-xs text-cream-500 animate-pulse-dot">Rendering diagram...</span>
      </div>
    );
  }

  return (
    <div
      className="overflow-x-auto rounded-lg border border-charcoal-50/20 bg-charcoal-400 p-4 [&_svg]:max-w-full"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
