"use client";

import { useState } from "react";
import {
  Plus,
  Trash2,
  Zap,
  Clock,
  GitPullRequest,
  AtSign,
  Play,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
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
import {
  useGetAutomations,
  useCreateAutomation,
  useDeleteAutomation,
  useToggleAutomation,
} from "@/api/automation";

const TRIGGER_ICONS = {
  cron: Clock,
  pr_event: GitPullRequest,
  github_mention: AtSign,
  manual: Play,
} as const;

const TRIGGER_LABELS = {
  cron: "Cron Schedule",
  pr_event: "PR Event",
  github_mention: "GitHub Mention",
  manual: "Manual",
} as const;

const ACTION_LABELS = {
  create_thread: "Create Thread",
  run_task: "Run Task",
  send_notification: "Send Notification",
} as const;

interface AutomationListProps {
  workspaceId: string;
}

export function AutomationList({ workspaceId }: AutomationListProps) {
  const { automations, automationsLoading, automationsEmpty } =
    useGetAutomations(workspaceId);
  const createAutomation = useCreateAutomation();
  const deleteAutomation = useDeleteAutomation();
  const toggleAutomation = useToggleAutomation();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formTriggerType, setFormTriggerType] = useState<string>("manual");
  const [formActionType, setFormActionType] = useState<string>("create_thread");
  const [formCronSchedule, setFormCronSchedule] = useState("");
  const [formActionMessage, setFormActionMessage] = useState("");

  function resetForm() {
    setFormName("");
    setFormDescription("");
    setFormTriggerType("manual");
    setFormActionType("create_thread");
    setFormCronSchedule("");
    setFormActionMessage("");
  }

  function buildTriggerConfig(): Record<string, unknown> {
    switch (formTriggerType) {
      case "cron":
        return { schedule: formCronSchedule };
      case "manual":
      default:
        return {};
    }
  }

  function buildActionConfig(): Record<string, unknown> {
    switch (formActionType) {
      case "create_thread":
        return { message: formActionMessage, projectId: "", repositoryId: "" };
      case "send_notification":
        return { channel: "in_app", message: formActionMessage };
      default:
        return {};
    }
  }

  async function handleCreate() {
    await createAutomation.mutateAsync({
      workspaceId,
      name: formName,
      description: formDescription || undefined,
      triggerType: formTriggerType,
      triggerConfig: buildTriggerConfig(),
      actionType: formActionType,
      actionConfig: buildActionConfig(),
    });
    resetForm();
    setIsCreateOpen(false);
  }

  async function handleDelete(automationId: string) {
    await deleteAutomation.mutateAsync({ automationId, workspaceId });
  }

  async function handleToggle(automationId: string) {
    await toggleAutomation.mutateAsync({ automationId, workspaceId });
  }

  if (automationsLoading) {
    return (
      <div className="text-muted-foreground text-xs py-8 text-center">
        Loading automations...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-medium">Automations</h2>
          <p className="text-muted-foreground text-[11px]">
            Automate workflows with triggers and actions.
          </p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => resetForm()}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              New Automation
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-sm">Create Automation</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <Input
                placeholder="Automation name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="h-8 text-xs"
              />
              <Input
                placeholder="Description (optional)"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                className="h-8 text-xs"
              />

              <div className="space-y-1">
                <label className="text-[11px] font-medium">Trigger</label>
                <Select
                  value={formTriggerType}
                  onValueChange={setFormTriggerType}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual" className="text-xs">
                      Manual
                    </SelectItem>
                    <SelectItem value="cron" className="text-xs">
                      Cron Schedule
                    </SelectItem>
                    <SelectItem value="pr_event" className="text-xs">
                      PR Event
                    </SelectItem>
                    <SelectItem value="github_mention" className="text-xs">
                      GitHub Mention
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {formTriggerType === "cron" && (
                <Input
                  placeholder="Cron expression (e.g. 0 9 * * 1-5)"
                  value={formCronSchedule}
                  onChange={(e) => setFormCronSchedule(e.target.value)}
                  className="h-8 font-mono text-xs"
                />
              )}

              <div className="space-y-1">
                <label className="text-[11px] font-medium">Action</label>
                <Select
                  value={formActionType}
                  onValueChange={setFormActionType}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="create_thread" className="text-xs">
                      Create Thread
                    </SelectItem>
                    <SelectItem value="run_task" className="text-xs">
                      Run Task
                    </SelectItem>
                    <SelectItem value="send_notification" className="text-xs">
                      Send Notification
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {(formActionType === "create_thread" ||
                formActionType === "send_notification") && (
                <Input
                  placeholder="Message template"
                  value={formActionMessage}
                  onChange={(e) => setFormActionMessage(e.target.value)}
                  className="h-8 text-xs"
                />
              )}

              <Button
                size="sm"
                className="h-7 text-xs"
                onClick={handleCreate}
                disabled={!formName || createAutomation.isPending}
              >
                Create
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {automationsEmpty ? (
        <div className="flex flex-col items-center gap-3 py-12 border border-border/50 rounded-md">
          <Zap className="text-muted-foreground h-8 w-8" />
          <p className="text-muted-foreground text-xs">
            No automations yet. Create one to get started.
          </p>
        </div>
      ) : (
        <div className="space-y-1">
          {automations.map((auto) => {
            const TriggerIcon = TRIGGER_ICONS[auto.triggerType] ?? Zap;
            return (
              <div
                key={auto.id}
                className="flex items-center justify-between rounded-md border border-border/50 px-3 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <TriggerIcon className="text-muted-foreground h-4 w-4 shrink-0" />
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium">{auto.name}</span>
                      <Badge
                        variant={auto.enabled ? "default" : "outline"}
                        className="text-[10px] h-4 px-1"
                      >
                        {auto.enabled ? "Active" : "Disabled"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground text-[11px]">
                        {TRIGGER_LABELS[auto.triggerType]} →{" "}
                        {ACTION_LABELS[auto.actionType]}
                      </span>
                      {auto.lastRunAt && (
                        <span className="text-muted-foreground text-[11px]">
                          Last run:{" "}
                          {new Date(auto.lastRunAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={auto.enabled}
                    onCheckedChange={() => handleToggle(auto.id)}
                    className="scale-75"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive"
                    onClick={() => handleDelete(auto.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
