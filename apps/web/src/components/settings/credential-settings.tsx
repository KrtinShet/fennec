"use client";

import { useState } from "react";
import {
  Plus,
  Trash2,
  Pencil,
  ShieldCheck,
  ShieldX,
  ShieldQuestion,
  KeyRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { SettingsSection } from "./settings-section";
import {
  useGetCredentials,
  useCreateCredential,
  useUpdateCredential,
  useDeleteCredential,
} from "@/api/credentials";

const PROVIDERS = [
  { value: "claude", label: "Claude (Anthropic)" },
  { value: "gemini", label: "Gemini (Google)" },
  { value: "codex", label: "Codex (OpenAI)" },
  { value: "amp", label: "Amp" },
  { value: "opencode", label: "OpenCode" },
] as const;

const CREDENTIAL_TYPES = [
  { value: "api_key", label: "API Key" },
  { value: "oauth", label: "OAuth Token" },
  { value: "platform", label: "Platform Credits" },
] as const;

interface CredentialSettingsProps {
  workspaceId: string;
}

const STATUS_CONFIG = {
  valid: { icon: ShieldCheck, className: "text-green-500", label: "Valid" },
  invalid: { icon: ShieldX, className: "text-destructive", label: "Invalid" },
  untested: {
    icon: ShieldQuestion,
    className: "text-muted-foreground",
    label: "Untested",
  },
} as const;

export function CredentialSettings({ workspaceId }: CredentialSettingsProps) {
  const { credentials, credentialsLoading, credentialsEmpty } =
    useGetCredentials(workspaceId);
  const createCredential = useCreateCredential();
  const updateCredential = useUpdateCredential();
  const deleteCredential = useDeleteCredential();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formProvider, setFormProvider] = useState("");
  const [formType, setFormType] = useState<"api_key" | "oauth" | "platform">(
    "api_key",
  );
  const [formValue, setFormValue] = useState("");

  function resetForm() {
    setFormProvider("");
    setFormType("api_key");
    setFormValue("");
    setEditingId(null);
  }

  async function handleCreate() {
    await createCredential.mutateAsync({
      workspaceId,
      provider: formProvider,
      type: formType,
      value: formType !== "platform" ? formValue : undefined,
    });
    resetForm();
    setIsCreateOpen(false);
  }

  async function handleUpdate() {
    if (!editingId) return;
    await updateCredential.mutateAsync({
      id: editingId,
      workspaceId,
      value: formValue || undefined,
    });
    resetForm();
  }

  async function handleDelete(id: string) {
    await deleteCredential.mutateAsync({ id, workspaceId });
  }

  if (credentialsLoading) {
    return (
      <SettingsSection
        title="Agent Credentials"
        description="Manage API keys and authentication for AI agent providers."
      >
        <div className="text-muted-foreground text-xs py-4 text-center">
          Loading...
        </div>
      </SettingsSection>
    );
  }

  return (
    <SettingsSection
      title="Agent Credentials"
      description="Manage API keys and authentication for AI agent providers."
    >
      {credentialsEmpty ? (
        <div className="flex flex-col items-center gap-3 py-8">
          <KeyRound className="text-muted-foreground h-8 w-8" />
          <p className="text-muted-foreground text-xs">
            No agent credentials configured yet.
          </p>
        </div>
      ) : (
        <div className="space-y-1">
          {credentials.map((cred) => {
            const statusCfg = STATUS_CONFIG[cred.status];
            const StatusIcon = statusCfg.icon;
            const providerLabel =
              PROVIDERS.find((p) => p.value === cred.provider)?.label ??
              cred.provider;
            const typeLabel =
              CREDENTIAL_TYPES.find((t) => t.value === cred.type)?.label ??
              cred.type;

            return (
              <div
                key={cred.id}
                className="flex items-center justify-between rounded-md border border-border/50 px-3 py-2"
              >
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium">{providerLabel}</span>
                    <Badge variant="outline" className="text-[10px] h-4 px-1">
                      {typeLabel}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusIcon className={`h-3 w-3 ${statusCfg.className}`} />
                    <span className={`text-[11px] ${statusCfg.className}`}>
                      {statusCfg.label}
                    </span>
                    {cred.maskedValue && (
                      <span className="text-muted-foreground font-mono text-[11px] ml-2">
                        {cred.maskedValue}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {cred.type !== "platform" && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => {
                        setEditingId(cred.id);
                        setFormValue("");
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive"
                    onClick={() => handleDelete(cred.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit inline form */}
      {editingId && (
        <div className="mt-3 space-y-2 rounded-md border border-border/50 p-3">
          <p className="text-xs font-medium">Update credential value</p>
          <Input
            placeholder="New value"
            value={formValue}
            onChange={(e) => setFormValue(e.target.value)}
            type="password"
            className="h-8 text-xs"
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              className="h-7 text-xs"
              onClick={handleUpdate}
              disabled={!formValue || updateCredential.isPending}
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
              Add Credential
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-sm">
                Add Agent Credential
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <Select value={formProvider} onValueChange={setFormProvider}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Select provider" />
                </SelectTrigger>
                <SelectContent>
                  {PROVIDERS.map((p) => (
                    <SelectItem
                      key={p.value}
                      value={p.value}
                      className="text-xs"
                    >
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={formType}
                onValueChange={(v) =>
                  setFormType(v as "api_key" | "oauth" | "platform")
                }
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Credential type" />
                </SelectTrigger>
                <SelectContent>
                  {CREDENTIAL_TYPES.map((t) => (
                    <SelectItem
                      key={t.value}
                      value={t.value}
                      className="text-xs"
                    >
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {formType !== "platform" && (
                <Input
                  placeholder={
                    formType === "api_key" ? "API Key" : "OAuth Token"
                  }
                  value={formValue}
                  onChange={(e) => setFormValue(e.target.value)}
                  type="password"
                  className="h-8 text-xs"
                />
              )}

              <Button
                size="sm"
                className="h-7 text-xs"
                onClick={handleCreate}
                disabled={
                  !formProvider ||
                  (formType !== "platform" && !formValue) ||
                  createCredential.isPending
                }
              >
                Add Credential
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </SettingsSection>
  );
}
