"use client";

import { useState } from "react";
import { Save, Trash2, FileCode, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { SettingsSection } from "./settings-section";
import {
  useGetSetupScript,
  useSaveSetupScript,
  useDeleteSetupScript,
} from "@/api/setup-script";

interface SetupScriptSettingsProps {
  repositoryId: string;
}

export function SetupScriptSettings({
  repositoryId,
}: SetupScriptSettingsProps) {
  const { setupScript, setupScriptLoading } = useGetSetupScript(repositoryId);
  const saveScript = useSaveSetupScript();
  const deleteScript = useDeleteSetupScript();

  if (setupScriptLoading) {
    return (
      <SettingsSection
        title="Setup Script"
        description="A bash script that runs once when a sandbox is first created."
      >
        <div className="text-muted-foreground text-xs py-4 text-center">
          Loading...
        </div>
      </SettingsSection>
    );
  }

  return (
    <SetupScriptEditor
      key={setupScript?.content ?? "empty"}
      repositoryId={repositoryId}
      setupScript={setupScript}
      saveScript={saveScript}
      deleteScript={deleteScript}
    />
  );
}

interface SetupScriptData {
  content?: string;
  lastRunAt?: string | null;
  lastExitCode?: number | null;
  lastDurationMs?: number | null;
}

function SetupScriptEditor({
  repositoryId,
  setupScript,
  saveScript,
  deleteScript,
}: {
  repositoryId: string;
  setupScript: SetupScriptData | null | undefined;
  saveScript: ReturnType<typeof useSaveSetupScript>;
  deleteScript: ReturnType<typeof useDeleteSetupScript>;
}) {
  const [content, setContent] = useState(setupScript?.content ?? "");
  const [isDirty, setIsDirty] = useState(false);

  async function handleSave() {
    await saveScript.mutateAsync({ repositoryId, content });
    setIsDirty(false);
  }

  async function handleDelete() {
    await deleteScript.mutateAsync(repositoryId);
    setContent("");
    setIsDirty(false);
  }

  return (
    <SettingsSection
      title="Setup Script"
      description="A bash script that runs once when a sandbox is first created. Use it to install dependencies, configure tools, or set up the environment."
    >
      {/* Last run info */}
      {setupScript?.lastRunAt && (
        <div className="mb-3 flex items-center gap-2">
          <Clock className="text-muted-foreground h-3 w-3" />
          <span className="text-muted-foreground text-[11px]">
            Last run: {new Date(setupScript.lastRunAt).toLocaleString()}
          </span>
          {setupScript!.lastExitCode != null && (
            <Badge
              variant={
                setupScript!.lastExitCode === 0 ? "default" : "destructive"
              }
              className="text-[10px] h-4 px-1"
            >
              exit {setupScript!.lastExitCode}
            </Badge>
          )}
          {setupScript!.lastDurationMs != null && (
            <span className="text-muted-foreground text-[11px]">
              ({Math.round(setupScript!.lastDurationMs! / 1000)}s)
            </span>
          )}
        </div>
      )}

      {/* Editor */}
      {!content && !isDirty ? (
        <div className="flex flex-col items-center gap-3 py-8">
          <FileCode className="text-muted-foreground h-8 w-8" />
          <p className="text-muted-foreground text-xs">
            No setup script configured.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={() => {
              setContent("#!/bin/bash\nset -e\n\n# Install dependencies\n");
              setIsDirty(true);
            }}
          >
            Create Script
          </Button>
        </div>
      ) : (
        <>
          <Textarea
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setIsDirty(true);
            }}
            placeholder="#!/bin/bash"
            className="min-h-[200px] font-mono text-xs resize-y"
          />
          <div className="mt-3 flex items-center gap-2">
            <Button
              size="sm"
              className="h-7 text-xs"
              onClick={handleSave}
              disabled={!isDirty || saveScript.isPending}
            >
              <Save className="mr-1 h-3.5 w-3.5" />
              Save
            </Button>
            {setupScript && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-xs text-destructive"
                onClick={handleDelete}
                disabled={deleteScript.isPending}
              >
                <Trash2 className="mr-1 h-3.5 w-3.5" />
                Delete
              </Button>
            )}
            {isDirty && (
              <span className="text-muted-foreground text-[11px]">
                Unsaved changes
              </span>
            )}
          </div>
        </>
      )}
    </SettingsSection>
  );
}
