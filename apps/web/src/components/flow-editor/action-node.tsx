"use client";

import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { MessageSquare, ListTodo, Bell } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface ActionNodeData {
  label: string;
  actionType: "create_thread" | "run_task" | "send_notification";
  message?: string;
  projectId?: string;
  repositoryId?: string;
  channel?: string;
  [key: string]: unknown;
}

function ActionNodeComponent({ data, selected }: NodeProps) {
  const nodeData = data as ActionNodeData;

  const icons = {
    create_thread: MessageSquare,
    run_task: ListTodo,
    send_notification: Bell,
  };
  const Icon = icons[nodeData.actionType] ?? ListTodo;

  const actionLabels = {
    create_thread: "Create Thread",
    run_task: "Run Task",
    send_notification: "Notification",
  };

  return (
    <div
      className={`rounded-lg border-2 bg-card px-4 py-3 min-w-[180px] shadow-sm ${
        selected ? "border-orange-500" : "border-orange-500/40"
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-orange-500 !w-2.5 !h-2.5 !border-2 !border-background"
      />
      <div className="flex items-center gap-2 mb-1">
        <Icon className="h-3.5 w-3.5 text-orange-500" />
        <span className="text-xs font-medium">{nodeData.label}</span>
      </div>
      <Badge
        variant="outline"
        className="text-[10px] h-4 px-1 border-orange-500/30 text-orange-400"
      >
        {actionLabels[nodeData.actionType]}
      </Badge>
      {nodeData.message && (
        <p className="text-muted-foreground text-[10px] mt-1 truncate max-w-[160px]">
          {nodeData.message}
        </p>
      )}
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-orange-500 !w-2.5 !h-2.5 !border-2 !border-background"
      />
    </div>
  );
}

export const ActionNode = memo(ActionNodeComponent);
