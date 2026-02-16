"use client";

import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { useCreatePersona, useUpdatePersona } from "@/api/personas";
import { useWorkspace } from "@/contexts/workspace-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";

interface PersonaEditorProps {
  open: boolean;
  personaId?: string | null;
  initialData?: {
    name: string;
    avatar: string;
    role: string;
    instructions: string;
  };
  onClose: () => void;
}

const AVATAR_OPTIONS = [
  "🤖",
  "👨‍💻",
  "👩‍💻",
  "🔍",
  "🛡️",
  "🚀",
  "📝",
  "⚙️",
  "🧪",
  "🎨",
  "🏗️",
  "📊",
];

export function PersonaEditor({
  open,
  personaId,
  initialData,
  onClose,
}: PersonaEditorProps) {
  const { currentWorkspace } = useWorkspace();
  const workspaceId = currentWorkspace?.id ?? "";

  const createPersona = useCreatePersona(workspaceId);
  const updatePersona = useUpdatePersona(workspaceId);

  const [name, setName] = useState(initialData?.name ?? "");
  const [avatar, setAvatar] = useState(initialData?.avatar ?? "🤖");
  const [role, setRole] = useState(initialData?.role ?? "");
  const [instructions, setInstructions] = useState(
    initialData?.instructions ?? "",
  );

  const isEditing = !!personaId;
  const isPending = createPersona.isPending || updatePersona.isPending;

  /* eslint-disable react-hooks/set-state-in-effect -- resetting form when sheet opens */
  useEffect(() => {
    if (open) {
      setName(initialData?.name ?? "");
      setAvatar(initialData?.avatar ?? "🤖");
      setRole(initialData?.role ?? "");
      setInstructions(initialData?.instructions ?? "");
    }
  }, [open, initialData]);
  /* eslint-enable react-hooks/set-state-in-effect */

  async function handleSave() {
    if (!name.trim() || !role.trim() || !instructions.trim()) {
      toast({ title: "Please fill in all required fields" });
      return;
    }

    try {
      if (isEditing && personaId) {
        await updatePersona.mutateAsync({
          personaId,
          updates: { name, avatar, role, instructions },
        });
        toast({ title: "Persona updated" });
      } else {
        await createPersona.mutateAsync({
          name,
          avatar,
          role,
          instructions,
        });
        toast({ title: "Persona created" });
      }
      onClose();
    } catch {
      toast({ title: `Failed to ${isEditing ? "update" : "create"} persona` });
    }
  }

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{isEditing ? "Edit Persona" : "New Persona"}</SheetTitle>
          <SheetDescription>
            {isEditing
              ? "Update the persona configuration."
              : "Create a new agent persona with a role and instructions."}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 mt-6">
          {/* Avatar */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Avatar
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {AVATAR_OPTIONS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => setAvatar(emoji)}
                  className={`h-9 w-9 rounded-lg border text-lg flex items-center justify-center transition-colors ${
                    avatar === emoji
                      ? "border-primary bg-primary/10"
                      : "border-border/50 bg-card hover:border-border"
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {/* Name */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Name
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Senior Engineer"
              className="border-border/50 bg-card"
            />
          </div>

          {/* Role */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Role
            </label>
            <Input
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. Full-Stack Developer"
              className="border-border/50 bg-card"
            />
            <p className="text-[10px] text-muted-foreground">
              Short title describing the agent&apos;s specialization.
            </p>
          </div>

          {/* Instructions */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Instructions
            </label>
            <Textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Write persona instructions in markdown..."
              rows={12}
              className="border-border/50 bg-card text-xs font-mono resize-none"
            />
            <p className="text-[10px] text-muted-foreground">
              Markdown instructions injected into the agent system prompt.
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-2">
            <Button
              size="sm"
              className="text-xs"
              onClick={handleSave}
              disabled={
                isPending ||
                !name.trim() ||
                !role.trim() ||
                !instructions.trim()
              }
            >
              {isPending && <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />}
              {isEditing ? "Save Changes" : "Create Persona"}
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
