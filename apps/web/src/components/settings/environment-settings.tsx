"use client";

import { useState } from "react";
import { Plus, Trash2, Pencil, Key } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { SettingsSection } from "./settings-section";
import {
  useGetEnvVars,
  useCreateEnvVar,
  useUpdateEnvVar,
  useDeleteEnvVar,
} from "@/api/environment";

interface EnvironmentSettingsProps {
  repositoryId: string;
}

export function EnvironmentSettings({
  repositoryId,
}: EnvironmentSettingsProps) {
  const { envVars, envVarsLoading, envVarsEmpty } = useGetEnvVars(repositoryId);
  const createEnvVar = useCreateEnvVar();
  const updateEnvVar = useUpdateEnvVar();
  const deleteEnvVar = useDeleteEnvVar();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formKey, setFormKey] = useState("");
  const [formValue, setFormValue] = useState("");
  const [formDescription, setFormDescription] = useState("");

  function resetForm() {
    setFormKey("");
    setFormValue("");
    setFormDescription("");
    setEditingId(null);
  }

  async function handleCreate() {
    await createEnvVar.mutateAsync({
      repositoryId,
      key: formKey,
      value: formValue,
      description: formDescription || undefined,
    });
    resetForm();
    setIsCreateOpen(false);
  }

  async function handleUpdate() {
    if (!editingId) return;
    await updateEnvVar.mutateAsync({
      id: editingId,
      repositoryId,
      value: formValue || undefined,
      description: formDescription || undefined,
    });
    resetForm();
  }

  async function handleDelete(id: string) {
    await deleteEnvVar.mutateAsync({ id, repositoryId });
  }

  if (envVarsLoading) {
    return (
      <SettingsSection
        title="Environment Variables"
        description="Manage encrypted environment variables for this repository."
      >
        <div className="text-muted-foreground text-xs py-4 text-center">
          Loading...
        </div>
      </SettingsSection>
    );
  }

  return (
    <SettingsSection
      title="Environment Variables"
      description="Manage encrypted environment variables for this repository."
    >
      {envVarsEmpty ? (
        <div className="flex flex-col items-center gap-3 py-8">
          <Key className="text-muted-foreground h-8 w-8" />
          <p className="text-muted-foreground text-xs">
            No environment variables configured yet.
          </p>
        </div>
      ) : (
        <div className="space-y-1">
          {envVars.map((envVar) => (
            <div
              key={envVar.id}
              className="flex items-center justify-between rounded-md border border-border/50 px-3 py-2"
            >
              <div className="flex flex-col gap-0.5">
                <span className="font-mono text-xs font-medium">
                  {envVar.key}
                </span>
                <span className="text-muted-foreground font-mono text-[11px]">
                  {envVar.maskedValue}
                </span>
                {envVar.description && (
                  <span className="text-muted-foreground text-[11px]">
                    {envVar.description}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => {
                    setEditingId(envVar.id);
                    setFormKey(envVar.key);
                    setFormValue("");
                    setFormDescription(envVar.description ?? "");
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-destructive"
                  onClick={() => handleDelete(envVar.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit inline form */}
      {editingId && (
        <div className="mt-3 space-y-2 rounded-md border border-border/50 p-3">
          <p className="text-xs font-medium">
            Update <span className="font-mono">{formKey}</span>
          </p>
          <Input
            placeholder="New value (leave empty to keep current)"
            value={formValue}
            onChange={(e) => setFormValue(e.target.value)}
            type="password"
            className="h-8 text-xs"
          />
          <Input
            placeholder="Description"
            value={formDescription}
            onChange={(e) => setFormDescription(e.target.value)}
            className="h-8 text-xs"
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              className="h-7 text-xs"
              onClick={handleUpdate}
              disabled={updateEnvVar.isPending}
            >
              Save
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs"
              onClick={resetForm}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Create dialog */}
      <div className="mt-3">
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => resetForm()}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              Add Variable
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-sm">
                Add Environment Variable
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <Input
                placeholder="KEY_NAME (e.g. API_KEY)"
                value={formKey}
                onChange={(e) => setFormKey(e.target.value.toUpperCase())}
                className="h-8 font-mono text-xs"
              />
              <Input
                placeholder="Value"
                value={formValue}
                onChange={(e) => setFormValue(e.target.value)}
                type="password"
                className="h-8 text-xs"
              />
              <Input
                placeholder="Description (optional)"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                className="h-8 text-xs"
              />
              <Button
                size="sm"
                className="h-7 text-xs"
                onClick={handleCreate}
                disabled={!formKey || !formValue || createEnvVar.isPending}
              >
                Add Variable
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </SettingsSection>
  );
}
