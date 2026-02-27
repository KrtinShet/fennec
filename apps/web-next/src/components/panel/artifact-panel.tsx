"use client";

export function ArtifactPanel(props: Record<string, unknown>) {
  const diagramId = props.diagramId as string | undefined;
  const content = props.content as string | undefined;
  const title = props.title as string | undefined;
  const type = props.type as string | undefined;

  return (
    <div className="flex flex-col gap-4 p-5">
      <div>
        <h3 className="text-sm font-semibold text-cream-100">{title ?? "Artifact"}</h3>
        {type && <span className="text-[10px] font-mono text-cream-500">{type}</span>}
      </div>
      {diagramId && (
        <span className="text-[10px] text-cream-500 font-mono">ID: {diagramId}</span>
      )}
      {content ? (
        <pre className="whitespace-pre-wrap text-xs text-cream-300 rounded-lg bg-charcoal-400 p-3 border border-charcoal-50/15">
          {content}
        </pre>
      ) : (
        <div className="flex items-center justify-center py-12 text-sm text-cream-500">
          No content to display
        </div>
      )}
    </div>
  );
}
