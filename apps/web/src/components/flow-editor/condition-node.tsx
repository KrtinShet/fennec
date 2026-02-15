"use client";

import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { GitBranch } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface ConditionNodeData {
  label: string;
  conditionType: "status_check" | "output_contains" | "cost_threshold";
  expression?: string;
  [key: string]: unknown;
}

function ConditionNodeComponent({ data, selected }: NodeProps) {
  const nodeData = data as ConditionNodeData;

  const conditionLabels = {
    status_check: "Status Check",
    output_contains: "Output Contains",
    cost_threshold: "Cost Threshold",
  };

  return (
    <div
      className={`rounded-lg border-2 bg-card px-4 py-3 min-w-[180px] shadow-sm ${
        selected ? "border-yellow-500" : "border-yellow-500/40"
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-yellow-500 !w-2.5 !h-2.5 !border-2 !border-background"
      />
      <div className="flex items-center gap-2 mb-1">
        <GitBranch className="h-3.5 w-3.5 text-yellow-500" />
        <span className="text-xs font-medium">{nodeData.label}</span>
      </div>
      <Badge
        variant="outline"
        className="text-[10px] h-4 px-1 border-yellow-500/30 text-yellow-400"
      >
        {conditionLabels[nodeData.conditionType] ?? "Condition"}
      </Badge>
      {nodeData.expression && (
        <p className="text-muted-foreground font-mono text-[10px] mt-1">
          {nodeData.expression}
        </p>
      )}
      <Handle
        type="source"
        position={Position.Bottom}
        id="true"
        style={{ left: "30%" }}
        className="!bg-green-500 !w-2.5 !h-2.5 !border-2 !border-background"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="false"
        style={{ left: "70%" }}
        className="!bg-red-500 !w-2.5 !h-2.5 !border-2 !border-background"
      />
      <div className="flex justify-between mt-1.5 px-1">
        <span className="text-[9px] text-green-500">True</span>
        <span className="text-[9px] text-red-500">False</span>
      </div>
    </div>
  );
}

export const ConditionNode = memo(ConditionNodeComponent);
