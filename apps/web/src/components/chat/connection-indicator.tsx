"use client";

import { cn } from "@/lib/utils";
import type { ConnectionStatus } from "@/lib/websocket";

interface ConnectionIndicatorProps {
  status: ConnectionStatus;
  className?: string;
}

export function ConnectionIndicator({
  status,
  className,
}: ConnectionIndicatorProps) {
  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <span
        className={cn(
          "h-2 w-2 rounded-full",
          status === "connected" && "bg-emerald-400",
          status === "connecting" && "bg-yellow-400 animate-pulse",
          status === "reconnecting" && "bg-yellow-400 animate-pulse",
          status === "disconnected" && "bg-muted-foreground/30",
          status === "error" && "bg-red-400",
        )}
      />
      <span className="text-[10px] text-muted-foreground/50 capitalize">
        {status === "reconnecting" ? "reconnecting" : status}
      </span>
    </div>
  );
}
