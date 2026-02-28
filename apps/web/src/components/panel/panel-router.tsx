"use client";

import dynamic from "next/dynamic";
import type { PanelType } from "@/hooks/use-panel";

const ArtifactPanel = dynamic(() => import("./artifact-panel").then(m => ({ default: m.ArtifactPanel })), {
  loading: () => <PanelSkeleton />,
});

const TaskDetailPanel = dynamic(() => import("./task-detail-panel").then(m => ({ default: m.TaskDetailPanel })), {
  loading: () => <PanelSkeleton />,
});

const AgentTheaterPanel = dynamic(() => import("./agent-theater-panel").then(m => ({ default: m.AgentTheaterPanel })), {
  loading: () => <PanelSkeleton />,
});

const IdeaWizardPanel = dynamic(() => import("./idea-wizard-panel").then(m => ({ default: m.IdeaWizardPanel })), {
  loading: () => <PanelSkeleton />,
});

const CreateTaskPanel = dynamic(() => import("./create-task-panel").then(m => ({ default: m.CreateTaskPanel })), {
  loading: () => <PanelSkeleton />,
});

const TaskTimelinePanel = dynamic(() => import("./task-timeline-panel").then(m => ({ default: m.TaskTimelinePanel })), {
  loading: () => <PanelSkeleton />,
});

function PanelSkeleton() {
  return (
    <div className="flex flex-col gap-3 p-5 animate-fade-in">
      <div className="h-5 w-2/3 rounded bg-charcoal-50/20 animate-shimmer" />
      <div className="h-4 w-full rounded bg-charcoal-50/10 animate-shimmer" />
      <div className="h-4 w-5/6 rounded bg-charcoal-50/10 animate-shimmer" />
      <div className="h-32 w-full rounded bg-charcoal-50/10 animate-shimmer mt-2" />
    </div>
  );
}

interface PanelRouterProps {
  type: PanelType;
  props: Record<string, unknown>;
}

export function PanelRouter({ type, props }: PanelRouterProps) {
  switch (type) {
    case "artifact":
      return <ArtifactPanel {...props} />;
    case "task-detail":
      return <TaskDetailPanel {...props} />;
    case "agent-theater":
      return <AgentTheaterPanel {...props} />;
    case "idea-wizard":
      return <IdeaWizardPanel {...props} />;
    case "create-task":
      return <CreateTaskPanel {...props} />;
    case "task-timeline":
      return <TaskTimelinePanel {...props} />;
    case "none":
      return null;
    default:
      return (
        <div className="flex items-center justify-center p-8">
          <span className="text-sm text-cream-500">Panel type not supported</span>
        </div>
      );
  }
}
