"use client";

import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useApiKeys, useCreateApiKey, useDeleteApiKey } from "@/hooks/use-org";
import { Card, SectionHeader, Badge, Button, Skeleton } from "@/components/ui";
import { relativeTime } from "@/lib/format";

export default function ApiKeysPage() {
  const { user } = useAuth();
  const orgId = user?.orgId ?? "";
  const { data: keys, isLoading } = useApiKeys(orgId);

  const createMutation = useCreateApiKey();
  const deleteMutation = useDeleteApiKey();

  const [keyName, setKeyName] = useState("");
  const [newKeyValue, setNewKeyValue] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!keyName.trim()) return;
    createMutation.mutate(
      { orgId, name: keyName.trim() },
      {
        onSuccess: (data) => {
          setNewKeyValue(data.key);
          setKeyName("");
        },
      },
    );
  }

  function handleCopy() {
    if (!newKeyValue) return;
    void navigator.clipboard.writeText(newKeyValue).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function dismissNewKey() {
    setNewKeyValue(null);
    setCopied(false);
  }

  function handleDelete(keyId: string) {
    if (deletingId === keyId) {
      deleteMutation.mutate({ orgId, keyId }, {
        onSettled: () => setDeletingId(null),
      });
    } else {
      setDeletingId(keyId);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-6">
      <SectionHeader title="API Keys" count={keys?.length} />

      {/* Create key form */}
      <Card className="p-5">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
          Generate New Key
        </h3>
        <form onSubmit={handleCreate} className="flex items-end gap-3">
          <div className="flex-1">
            <label className="mb-1 block text-xs text-text-muted">Label</label>
            <input
              type="text"
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder="e.g. CI/CD Pipeline"
              required
              className="w-full rounded-lg border border-border-default bg-bg-sunken px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/50 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500"
            />
          </div>
          <Button type="submit" size="md" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Generating..." : "Generate"}
          </Button>
        </form>
        {createMutation.isError && (
          <p className="mt-2 text-xs text-fennec-red-400">
            {createMutation.error instanceof Error ? createMutation.error.message : "Failed to create key"}
          </p>
        )}
      </Card>

      {/* Newly created key display */}
      {newKeyValue && (
        <Card className="border-teal-500/30 bg-teal-500/5 p-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-teal-300">Key created successfully</span>
            </div>
            <p className="text-[11px] text-text-muted">
              Copy this key now. You will not be able to see it again.
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded-lg border border-border-default bg-bg-sunken px-3 py-2 font-mono text-xs text-text-primary break-all">
                {newKeyValue}
              </code>
              <Button variant="secondary" size="sm" onClick={handleCopy}>
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <Button variant="ghost" size="sm" onClick={dismissNewKey}>
              Dismiss
            </Button>
          </div>
        </Card>
      )}

      {/* Key list */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <Card key={i} className="px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="flex-1 space-y-1">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : keys && keys.length > 0 ? (
        <div className="space-y-1.5">
          {keys.map((apiKey) => (
            <Card key={apiKey.id} className="px-4 py-3">
              <div className="flex items-center gap-3">
                {/* Key info */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-medium text-text-primary">
                      {apiKey.name}
                    </p>
                    <Badge variant="muted" size="sm">
                      {apiKey.prefix}...
                    </Badge>
                  </div>
                  <div className="mt-0.5 flex items-center gap-3 text-[11px] text-text-muted">
                    <span>Created {relativeTime(apiKey.createdAt)}</span>
                    {apiKey.lastUsedAt && (
                      <span>Last used {relativeTime(apiKey.lastUsedAt)}</span>
                    )}
                    {apiKey.expiresAt && (
                      <span>
                        Expires {new Date(apiKey.expiresAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>

                {/* Delete */}
                <Button
                  variant={deletingId === apiKey.id ? "danger" : "ghost"}
                  size="sm"
                  onClick={() => handleDelete(apiKey.id)}
                  disabled={deleteMutation.isPending}
                >
                  {deletingId === apiKey.id ? "Confirm" : "Delete"}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-5">
          <p className="text-sm text-text-muted">No API keys yet. Generate one above.</p>
        </Card>
      )}
    </div>
  );
}
