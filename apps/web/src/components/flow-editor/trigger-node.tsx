"use client";

import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Clock, Webhook, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface TriggerNodeData {
  label: string;
  triggerType: "cron" | "webhook" | "manual";
  schedule?: string;
  webhookUrl?: string;
  [key: string]: unknown;
}

function TriggerNodeComponent({ data, selected }: NodeProps) {
  const nodeData = data as TriggerNodeData;

  const icons = {
    cron: Clock,
    webhook: Webhook,
    manual: Play,
  };
  const Icon = icons[nodeData.triggerType] ?? Play;

  return (
    <div
      className={`rounded-lg border-2 bg-card px-4 py-3 min-w-[180px] shadow-sm ${
        selected ? "border-blue-500" : "border-blue-500/40"
      }`}
    >
      <div className="flex items-center gap-2 mb-1">
        <Icon className="h-3.5 w-3.5 text-blue-500" />
        <span className="text-xs font-medium">{nodeData.label}</span>
      </div>
      <Badge
        variant="outline"
        className="text-[10px] h-4 px-1 border-blue-500/30 text-blue-400"
      >
        {nodeData.triggerType}
      </Badge>
      {nodeData.triggerType === "cron" && nodeData.schedule && (
        <p className="text-muted-foreground font-mono text-[10px] mt-1">
          {nodeData.schedule}
        </p>
      )}
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-blue-500 !w-2.5 !h-2.5 !border-2 !border-background"
      />
    </div>
  );
}

export const TriggerNode = memo(TriggerNodeComponent);
