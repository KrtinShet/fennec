"use client";

import { Badge } from "@/components/ui/badge";

export function IdeaWizardPanel(props: Record<string, unknown>) {
  const ideaId = props.ideaId as string | undefined;
  const title = props.title as string | undefined;
  const status = props.status as string | undefined;

  return (
    <div className="flex flex-col gap-4 p-5">
      <div>
        <h3 className="text-sm font-semibold text-cream-100">{title ?? "Idea Wizard"}</h3>
        {ideaId && <span className="text-[10px] text-cream-500 font-mono">#{ideaId}</span>}
      </div>
      {status && (
        <div><Badge variant="outline">{status}</Badge></div>
      )}
      <div className="flex items-center justify-center py-12 text-sm text-cream-500">
        {ideaId ? "Idea elaboration coming soon" : "No idea selected"}
      </div>
    </div>
  );
}
