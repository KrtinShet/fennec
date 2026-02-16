"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2, Zap, AlertCircle, Send } from "lucide-react";
import {
  useGetIntegrations,
  useDeleteIntegration,
  useTestIntegration,
} from "@/api/integrations";
import { useWorkspace } from "@/contexts/workspace-context";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { SlackConfigSheet } from "./slack-config";

const STATUS_CONFIG = {
  active: { label: "Active", color: "text-green-400 bg-green-400/10" },
  inactive: { label: "Inactive", color: "text-muted-foreground bg-muted/50" },
  error: { label: "Error", color: "text-red-400 bg-red-400/10" },
};

const TYPE_CONFIG: Record<string, { label: string; icon: string }> = {
  slack: { label: "Slack", icon: "#" },
};

export function IntegrationList() {
  const { currentWorkspace } = useWorkspace();
  const workspaceId = currentWorkspace?.id ?? "";

  const { integrations, integrationsLoading, integrationsEmpty } =
    useGetIntegrations(workspaceId);
  const deleteIntegration = useDeleteIntegration(workspaceId);
  const testIntegration = useTestIntegration(workspaceId);

  const [showSlackConfig, setShowSlackConfig] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  async function handleDelete(id: string) {
    try {
      await deleteIntegration.mutateAsync(id);
      toast({ title: "Integration removed" });
    } catch {
      toast({ title: "Failed to remove integration" });
    }
  }

  async function handleTest(id: string) {
    try {
      await testIntegration.mutateAsync(id);
      toast({ title: "Test notification sent" });
    } catch {
      toast({ title: "Test notification failed" });
    }
  }

  if (integrationsLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-medium">Integrations</h3>
          <p className="text-[11px] text-muted-foreground">
            Connect external services for notifications and automation.
          </p>
        </div>
        <Button
          size="sm"
          className="text-xs"
          onClick={() => {
            setEditingId(null);
            setShowSlackConfig(true);
          }}
        >
          <Plus className="mr-1.5 h-3 w-3" />
          Add Integration
        </Button>
      </div>

      {integrationsEmpty ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Zap className="h-8 w-8 text-muted-foreground/30 mb-3" />
          <p className="text-sm text-muted-foreground">
            No integrations configured
          </p>
          <p className="text-[11px] text-muted-foreground/60 mt-1">
            Add a Slack integration to receive notifications.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {integrations.map((integ) => {
            const typeConfig = TYPE_CONFIG[integ.type];
            const statusConfig =
              STATUS_CONFIG[integ.status as keyof typeof STATUS_CONFIG];

            return (
              <div
                key={integ.id}
                className="flex items-center gap-3 rounded-lg border border-border/30 bg-card/50 px-4 py-3"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-muted/50 text-sm font-mono">
                  {typeConfig?.icon ?? "?"}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate">
                      {integ.name}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] px-1.5 py-0",
                        statusConfig?.color,
                      )}
                    >
                      {statusConfig?.label ?? integ.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] text-muted-foreground capitalize">
                      {typeConfig?.label ?? integ.type}
                    </span>
                    {integ.lastError && (
                      <span className="text-[10px] text-red-400 flex items-center gap-1">
                        <AlertCircle className="h-2.5 w-2.5" />
                        {integ.lastError}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0"
                    onClick={() => handleTest(integ.id)}
                    title="Send test notification"
                  >
                    <Send className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0"
                    onClick={() => {
                      setEditingId(integ.id);
                      setShowSlackConfig(true);
                    }}
                    title="Edit"
                  >
                    <Zap className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-red-400 hover:text-red-300"
                    onClick={() => handleDelete(integ.id)}
                    title="Remove"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <SlackConfigSheet
        open={showSlackConfig}
        integrationId={editingId}
        initialData={
          editingId ? integrations.find((i) => i.id === editingId) : undefined
        }
        onClose={() => {
          setShowSlackConfig(false);
          setEditingId(null);
        }}
      />
    </div>
  );
}
