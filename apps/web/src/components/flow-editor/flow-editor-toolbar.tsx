"use client";

import {
  Clock,
  Webhook,
  Play,
  MessageSquare,
  ListTodo,
  Bell,
  GitBranch,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface FlowEditorToolbarProps {
  onAddNode: (type: string, nodeData: Record<string, unknown>) => void;
}

const NODE_PALETTE = [
  {
    group: "Triggers",
    items: [
      {
        type: "trigger",
        icon: Play,
        label: "Manual",
        data: { label: "Manual Trigger", triggerType: "manual" },
      },
      {
        type: "trigger",
        icon: Clock,
        label: "Cron",
        data: { label: "Cron Schedule", triggerType: "cron", schedule: "" },
      },
      {
        type: "trigger",
        icon: Webhook,
        label: "Webhook",
        data: { label: "Webhook", triggerType: "webhook" },
      },
    ],
  },
  {
    group: "Actions",
    items: [
      {
        type: "action",
        icon: MessageSquare,
        label: "Thread",
        data: {
          label: "Create Thread",
          actionType: "create_thread",
          message: "",
        },
      },
      {
        type: "action",
        icon: ListTodo,
        label: "Task",
        data: { label: "Run Task", actionType: "run_task" },
      },
      {
        type: "action",
        icon: Bell,
        label: "Notify",
        data: {
          label: "Notification",
          actionType: "send_notification",
          channel: "in_app",
          message: "",
        },
      },
    ],
  },
  {
    group: "Logic",
    items: [
      {
        type: "condition",
        icon: GitBranch,
        label: "Condition",
        data: {
          label: "Condition",
          conditionType: "status_check",
          expression: "",
        },
      },
    ],
  },
];

export function FlowEditorToolbar({ onAddNode }: FlowEditorToolbarProps) {
  return (
    <div className="absolute left-3 top-3 z-10 flex flex-col gap-3 rounded-lg border border-border/50 bg-card/95 backdrop-blur-sm p-2 shadow-md">
      {NODE_PALETTE.map((group) => (
        <div key={group.group} className="space-y-1">
          <span className="text-muted-foreground text-[9px] font-medium uppercase tracking-wider px-1">
            {group.group}
          </span>
          <div className="flex flex-col gap-0.5">
            {group.items.map((item) => (
              <Tooltip key={`${item.type}-${item.label}`}>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-full justify-start gap-2 px-2 text-xs"
                    onClick={() => onAddNode(item.type, item.data)}
                  >
                    <item.icon className="h-3.5 w-3.5" />
                    {item.label}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right" className="text-xs">
                  Add {item.label} node
                </TooltipContent>
              </Tooltip>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
