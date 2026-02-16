"use client";

import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { useCreateIntegration, useUpdateIntegration } from "@/api/integrations";
import { useWorkspace } from "@/contexts/workspace-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";

interface SlackConfigSheetProps {
  open: boolean;
  integrationId?: string | null;
  initialData?: {
    name: string;
    config: Record<string, unknown>;
  };
  onClose: () => void;
}

export function SlackConfigSheet({
  open,
  integrationId,
  initialData,
  onClose,
}: SlackConfigSheetProps) {
  const { currentWorkspace } = useWorkspace();
  const workspaceId = currentWorkspace?.id ?? "";

  const createIntegration = useCreateIntegration(workspaceId);
  const updateIntegration = useUpdateIntegration(workspaceId);

  const [name, setName] = useState(initialData?.name ?? "Slack");
  const [webhookUrl, setWebhookUrl] = useState(
    (initialData?.config?.webhookUrl as string) ?? "",
  );
  const [defaultChannel, setDefaultChannel] = useState(
    (initialData?.config?.defaultChannel as string) ?? "",
  );

  const isEditing = !!integrationId;
  const isPending = createIntegration.isPending || updateIntegration.isPending;

  /* eslint-disable react-hooks/set-state-in-effect -- resetting form when sheet opens */
  useEffect(() => {
    if (open) {
      setName(initialData?.name ?? "Slack");
      setWebhookUrl((initialData?.config?.webhookUrl as string) ?? "");
      setDefaultChannel((initialData?.config?.defaultChannel as string) ?? "");
    }
  }, [open, initialData]);
  /* eslint-enable react-hooks/set-state-in-effect */

  async function handleSave() {
    if (!name.trim() || !webhookUrl.trim()) {
      toast({ title: "Please fill in all required fields" });
      return;
    }

    if (!webhookUrl.startsWith("https://hooks.slack.com/")) {
      toast({ title: "Webhook URL must start with https://hooks.slack.com/" });
      return;
    }

    const config: Record<string, unknown> = { webhookUrl };
    if (defaultChannel.trim()) {
      config.defaultChannel = defaultChannel.trim();
    }

    try {
      if (isEditing && integrationId) {
        await updateIntegration.mutateAsync({
          integrationId,
          updates: { name, config },
        });
        toast({ title: "Integration updated" });
      } else {
        await createIntegration.mutateAsync({
          type: "slack",
          name,
          config,
        });
        toast({ title: "Slack integration added" });
      }
      onClose();
    } catch {
      toast({
        title: `Failed to ${isEditing ? "update" : "create"} integration`,
      });
    }
  }

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>
            {isEditing ? "Edit Slack Integration" : "Add Slack Integration"}
          </SheetTitle>
          <SheetDescription>
            {isEditing
              ? "Update the Slack webhook configuration."
              : "Connect Slack to receive notifications from Fennec."}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 mt-6">
          {/* Name */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Integration Name
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Slack Notifications"
              className="border-border/50 bg-card"
            />
          </div>

          {/* Webhook URL */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Webhook URL
            </label>
            <Input
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://hooks.slack.com/services/..."
              className="border-border/50 bg-card font-mono text-xs"
            />
            <p className="text-[10px] text-muted-foreground">
              Create an incoming webhook in your Slack workspace settings.
            </p>
          </div>

          {/* Default Channel */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Default Channel (optional)
            </label>
            <Input
              value={defaultChannel}
              onChange={(e) => setDefaultChannel(e.target.value)}
              placeholder="#general"
              className="border-border/50 bg-card"
            />
            <p className="text-[10px] text-muted-foreground">
              Override the webhook&apos;s default channel.
            </p>
          </div>

          {/* Notification Events */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Notification Events
            </label>
            <div className="space-y-1.5">
              {[
                { event: "thread_activity", label: "Thread Activity" },
                { event: "task_completed", label: "Task Completed" },
                { event: "task_failed", label: "Task Failed" },
                { event: "sprint_completed", label: "Sprint Completed" },
                { event: "approval_requested", label: "Approval Requested" },
              ].map(({ event, label }) => (
                <label
                  key={event}
                  className="flex items-center gap-2 text-xs text-muted-foreground"
                >
                  <input
                    type="checkbox"
                    defaultChecked
                    className="rounded border-border/50"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-2">
            <Button
              size="sm"
              className="text-xs"
              onClick={handleSave}
              disabled={isPending || !name.trim() || !webhookUrl.trim()}
            >
              {isPending && <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />}
              {isEditing ? "Save Changes" : "Add Integration"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={onClose}
              disabled={isPending}
            >
              Cancel
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
