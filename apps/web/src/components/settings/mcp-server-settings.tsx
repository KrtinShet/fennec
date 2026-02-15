"use client";

import { useState } from "react";
import { Plus, Trash2, Pencil, Server } from "lucide-react";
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
import { SettingsSection } from "./settings-section";
import {
  useGetMcpServers,
  useCreateMcpServer,
  useUpdateMcpServer,
  useDeleteMcpServer,
} from "@/api/mcp-config";

interface McpServerSettingsProps {
  repositoryId: string;
}

export function McpServerSettings({ repositoryId }: McpServerSettingsProps) {
  const { mcpServers, mcpServersLoading, mcpServersEmpty } =
    useGetMcpServers(repositoryId);
  const createMcpServer = useCreateMcpServer();
  const updateMcpServer = useUpdateMcpServer();
  const deleteMcpServer = useDeleteMcpServer();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formCommand, setFormCommand] = useState("");
  const [formArgs, setFormArgs] = useState("");
  const [formTransport, setFormTransport] = useState("stdio");

  function resetForm() {
    setFormName("");
    setFormCommand("");
    setFormArgs("");
    setFormTransport("stdio");
    setEditingId(null);
  }

  async function handleCreate() {
    await createMcpServer.mutateAsync({
      repositoryId,
      name: formName,
      command: formCommand,
      args: formArgs ? formArgs.split(" ") : [],
      transport: formTransport,
    });
    resetForm();
    setIsCreateOpen(false);
  }

  async function handleUpdate() {
    if (!editingId) return;
    await updateMcpServer.mutateAsync({
      id: editingId,
      repositoryId,
      updates: {
        command: formCommand || undefined,
        args: formArgs ? formArgs.split(" ") : undefined,
        transport: formTransport || undefined,
      },
    });
    resetForm();
  }

  async function handleDelete(id: string) {
    await deleteMcpServer.mutateAsync({ id, repositoryId });
  }

  if (mcpServersLoading) {
    return (
      <SettingsSection
        title="MCP Servers"
        description="Configure Model Context Protocol servers for agent tools."
      >
        <div className="text-muted-foreground text-xs py-4 text-center">
          Loading...
        </div>
      </SettingsSection>
    );
  }

  return (
    <SettingsSection
      title="MCP Servers"
      description="Configure Model Context Protocol servers for agent tools."
    >
      {mcpServersEmpty ? (
        <div className="flex flex-col items-center gap-3 py-8">
          <Server className="text-muted-foreground h-8 w-8" />
          <p className="text-muted-foreground text-xs">
            No MCP servers configured yet.
          </p>
        </div>
      ) : (
        <div className="space-y-1">
          {mcpServers.map((server) => (
            <div
              key={server.id}
              className="flex items-center justify-between rounded-md border border-border/50 px-3 py-2"
            >
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium">{server.name}</span>
                  <Badge variant="outline" className="text-[10px] h-4 px-1">
                    {server.transport}
                  </Badge>
                </div>
                <span className="text-muted-foreground font-mono text-[11px]">
                  {server.command}
                  {server.args.length > 0 ? ` ${server.args.join(" ")}` : ""}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => {
                    setEditingId(server.id);
                    setFormName(server.name);
                    setFormCommand(server.command);
                    setFormArgs(server.args.join(" "));
                    setFormTransport(server.transport);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-destructive"
                  onClick={() => handleDelete(server.id)}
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
            Update <span className="font-mono">{formName}</span>
          </p>
          <Input
            placeholder="Command (e.g. npx)"
            value={formCommand}
            onChange={(e) => setFormCommand(e.target.value)}
            className="h-8 font-mono text-xs"
          />
          <Input
            placeholder="Arguments (space-separated)"
            value={formArgs}
            onChange={(e) => setFormArgs(e.target.value)}
            className="h-8 font-mono text-xs"
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              className="h-7 text-xs"
              onClick={handleUpdate}
              disabled={updateMcpServer.isPending}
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
              Add MCP Server
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-sm">Add MCP Server</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <Input
                placeholder="Server name (e.g. my-tools)"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="h-8 text-xs"
              />
              <Input
                placeholder="Command (e.g. npx)"
                value={formCommand}
                onChange={(e) => setFormCommand(e.target.value)}
                className="h-8 font-mono text-xs"
              />
              <Input
                placeholder="Arguments (space-separated)"
                value={formArgs}
                onChange={(e) => setFormArgs(e.target.value)}
                className="h-8 font-mono text-xs"
              />
              <Button
                size="sm"
                className="h-7 text-xs"
                onClick={handleCreate}
                disabled={
                  !formName || !formCommand || createMcpServer.isPending
                }
              >
                Add Server
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </SettingsSection>
  );
}
