"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import {
  useGetWebhookMappings,
  useCreateWebhookMapping,
  useUpdateWebhookMapping,
  useDeleteWebhookMapping,
} from "@/api/webhook-flow";
import { useGetFlows } from "@/api/flow";
import { Trash2, Plus } from "lucide-react";

// ----------------------------------------------------------------------

const WEBHOOK_EVENT_TYPES = [
  { value: "github.pull_request", label: "GitHub: Pull Request" },
  { value: "github.push", label: "GitHub: Push" },
  { value: "github.issue_comment", label: "GitHub: Issue Comment" },
  {
    value: "github.pull_request_review_comment",
    label: "GitHub: PR Review Comment",
  },
  { value: "github.check_run", label: "GitHub: Check Run" },
];

// ----------------------------------------------------------------------

interface WebhookMappingProps {
  workspaceId: string;
  projectId: string;
}

export function WebhookMapping({
  workspaceId,
  projectId,
}: WebhookMappingProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedEventType, setSelectedEventType] = useState<string>("");
  const [selectedFlowId, setSelectedFlowId] = useState<string>("");

  const { webhookMappings, webhookMappingsLoading } =
    useGetWebhookMappings(workspaceId);
  const { flows } = useGetFlows(projectId);
  const createMapping = useCreateWebhookMapping(workspaceId);
  const updateMapping = useUpdateWebhookMapping(workspaceId);
  const deleteMapping = useDeleteWebhookMapping(workspaceId);

  const handleCreate = async () => {
    if (!selectedEventType || !selectedFlowId) {
      toast({ title: "Please select both event type and flow" });
      return;
    }

    try {
      await createMapping.mutateAsync({
        eventType: selectedEventType,
        flowId: selectedFlowId,
        enabled: true,
      });
      toast({ title: "Webhook mapping created" });
      setIsDialogOpen(false);
      setSelectedEventType("");
      setSelectedFlowId("");
    } catch {
      toast({ title: "Failed to create webhook mapping" });
    }
  };

  const handleToggle = async (mappingId: string, enabled: boolean) => {
    try {
      await updateMapping.mutateAsync({
        mappingId,
        updates: { enabled },
      });
      toast({ title: enabled ? "Mapping enabled" : "Mapping disabled" });
    } catch {
      toast({ title: "Failed to update mapping" });
    }
  };

  const handleDelete = async (mappingId: string) => {
    try {
      await deleteMapping.mutateAsync(mappingId);
      toast({ title: "Webhook mapping deleted" });
    } catch {
      toast({ title: "Failed to delete mapping" });
    }
  };

  const getEventTypeLabel = (eventType: string) => {
    const event = WEBHOOK_EVENT_TYPES.find((e) => e.value === eventType);
    return event?.label ?? eventType;
  };

  const getFlowName = (flowId: string) => {
    const flow = flows.find((f) => f.id === flowId);
    return flow?.name ?? "Unknown Flow";
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Webhook Mappings</h3>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline">
              <Plus className="mr-2 h-4 w-4" />
              Add Mapping
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Webhook Mapping</DialogTitle>
              <DialogDescription>
                Map a webhook event to trigger a flow automatically
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
                  Event Type
                </label>
                <Select
                  value={selectedEventType}
                  onValueChange={setSelectedEventType}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select event type" />
                  </SelectTrigger>
                  <SelectContent>
                    {WEBHOOK_EVENT_TYPES.map((event) => (
                      <SelectItem key={event.value} value={event.value}>
                        {event.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
                  Target Flow
                </label>
                <Select
                  value={selectedFlowId}
                  onValueChange={setSelectedFlowId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select flow" />
                  </SelectTrigger>
                  <SelectContent>
                    {flows
                      .filter((f) => f.status === "active")
                      .map((flow) => (
                        <SelectItem key={flow.id} value={flow.id}>
                          {flow.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreate} disabled={createMapping.isPending}>
                {createMapping.isPending ? "Creating..." : "Create"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {webhookMappingsLoading ? (
        <div className="text-sm text-muted-foreground">Loading mappings...</div>
      ) : webhookMappings.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="text-sm text-muted-foreground">
            No webhook mappings configured. Add one to trigger flows
            automatically from external events.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {webhookMappings.map((mapping) => (
            <div
              key={mapping.id}
              className="flex items-center justify-between rounded-lg border p-4"
            >
              <div className="flex-1 space-y-1">
                <div className="font-medium">
                  {getEventTypeLabel(mapping.eventType)}
                </div>
                <div className="text-sm text-muted-foreground">
                  Triggers: {getFlowName(mapping.flowId)}
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <label htmlFor={`enabled-${mapping.id}`} className="text-sm">
                    Enabled
                  </label>
                  <Switch
                    id={`enabled-${mapping.id}`}
                    checked={mapping.enabled}
                    onCheckedChange={(checked) =>
                      handleToggle(mapping.id, checked)
                    }
                  />
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(mapping.id)}
                  disabled={deleteMapping.isPending}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
