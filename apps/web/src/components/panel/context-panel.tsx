"use client";

import { usePanelState } from "@/hooks/use-panel";
import { SlidePanel } from "@/components/ui/slide-panel";
import { PanelRouter } from "./panel-router";

const PANEL_TITLES: Record<string, string> = {
  artifact: "Artifact",
  "task-detail": "Task Detail",
  "agent-theater": "Agent Theater",
  "idea-wizard": "Idea Wizard",
  "create-task": "Create Task",
};

const PANEL_WIDTHS: Record<string, string> = {
  artifact: "w-[560px]",
  "task-detail": "w-[480px]",
  "agent-theater": "w-[560px]",
  "idea-wizard": "w-[480px]",
  "create-task": "w-[480px]",
};

export function ContextPanel() {
  const { type, props, closePanel } = usePanelState();
  const isOpen = type !== "none";
  const title = (props.panelTitle as string | undefined) ?? PANEL_TITLES[type] ?? undefined;
  const width = PANEL_WIDTHS[type] ?? "w-[480px]";

  return (
    <SlidePanel open={isOpen} onClose={closePanel} title={title} width={width}>
      <PanelRouter type={type} props={props} />
    </SlidePanel>
  );
}
