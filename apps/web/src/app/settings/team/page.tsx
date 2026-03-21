"use client";

import { useState } from "react";
import { useAuth, usePermissions } from "@/hooks/use-auth";
import {
  useOrgMembers,
  useInviteMember,
  useUpdateMemberRole,
  useRemoveMember,
} from "@/hooks/use-org";
import { Card, SectionHeader, Badge, Button, Skeleton } from "@/components/ui";
import type { Role } from "@/lib/types";
import { redirect } from "next/navigation";

const ROLE_OPTIONS: Role[] = ["viewer", "developer", "admin", "owner"];

const ROLE_BADGE_VARIANT: Record<Role, "teal" | "default" | "red" | "muted"> = {
  owner: "red",
  admin: "teal",
  developer: "default",
  viewer: "muted",
};

export default function TeamSettingsPage() {
  const { user } = useAuth();
  const { allowed: isAdmin } = usePermissions("admin");
  const orgId = user?.orgId ?? "";
  const { data: members, isLoading } = useOrgMembers(orgId);

  const inviteMutation = useInviteMember();
  const updateRoleMutation = useUpdateMemberRole();
  const removeMutation = useRemoveMember();

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Role>("developer");
  const [removingId, setRemovingId] = useState<string | null>(null);

  if (!isAdmin) {
    redirect("/settings");
  }

  function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    inviteMutation.mutate(
      { orgId, email: inviteEmail.trim(), role: inviteRole },
      {
        onSuccess: () => {
          setInviteEmail("");
          setInviteRole("developer");
        },
      },
    );
  }

  function handleRoleChange(memberId: string, newRole: string) {
    updateRoleMutation.mutate({ orgId, memberId, role: newRole });
  }

  function handleRemove(memberId: string) {
    if (removingId === memberId) {
      removeMutation.mutate({ orgId, memberId }, {
        onSettled: () => setRemovingId(null),
      });
    } else {
      setRemovingId(memberId);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-6">
      <SectionHeader title="Team Members" count={members?.length} />

      {/* Invite form */}
      <Card className="p-5">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
          Invite Member
        </h3>
        <form onSubmit={handleInvite} className="flex items-end gap-3">
          <div className="flex-1">
            <label className="mb-1 block text-xs text-text-muted">Email</label>
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="colleague@example.com"
              required
              className="w-full rounded-lg border border-border-default bg-bg-sunken px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/50 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500"
            />
          </div>
          <div className="w-32">
            <label className="mb-1 block text-xs text-text-muted">Role</label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as Role)}
              className="w-full rounded-lg border border-border-default bg-bg-sunken px-3 py-2 text-sm text-text-primary focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500"
            >
              {ROLE_OPTIONS.filter((r) => r !== "owner").map((r) => (
                <option key={r} value={r}>
                  {r.charAt(0).toUpperCase() + r.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" size="md" disabled={inviteMutation.isPending}>
            {inviteMutation.isPending ? "Inviting..." : "Invite"}
          </Button>
        </form>
        {inviteMutation.isError && (
          <p className="mt-2 text-xs text-fennec-red-400">
            {inviteMutation.error instanceof Error ? inviteMutation.error.message : "Failed to invite member"}
          </p>
        )}
      </Card>

      {/* Member list */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="px-4 py-3">
              <div className="flex items-center gap-3">
                <Skeleton className="h-8 w-8 rounded-full" />
                <div className="flex-1 space-y-1">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : members && members.length > 0 ? (
        <div className="space-y-1.5">
          {members.map((member) => {
            const isSelf = member.userId === user?.id;
            return (
              <Card key={member.id} className="px-4 py-3">
                <div className="flex items-center gap-3">
                  {/* Avatar */}
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-bg-elevated text-xs font-semibold text-text-secondary">
                    {(member.name ?? "?").charAt(0).toUpperCase()}
                  </div>

                  {/* Name + email */}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-text-primary">
                      {member.name}
                      {isSelf && (
                        <span className="ml-1.5 text-[10px] text-text-muted">(you)</span>
                      )}
                    </p>
                    <p className="truncate text-[11px] text-text-muted">{member.email}</p>
                  </div>

                  {/* Role badge / selector */}
                  {isSelf ? (
                    <Badge variant={ROLE_BADGE_VARIANT[member.role]} size="sm">
                      {member.role}
                    </Badge>
                  ) : (
                    <select
                      value={member.role}
                      onChange={(e) => handleRoleChange(member.id, e.target.value)}
                      disabled={updateRoleMutation.isPending}
                      className="rounded-md border border-border-default bg-bg-sunken px-2 py-1 text-xs text-text-primary focus:border-teal-500 focus:outline-none"
                    >
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r.charAt(0).toUpperCase() + r.slice(1)}
                        </option>
                      ))}
                    </select>
                  )}

                  {/* Remove button */}
                  {!isSelf && (
                    <Button
                      variant={removingId === member.id ? "danger" : "ghost"}
                      size="sm"
                      onClick={() => handleRemove(member.id)}
                      disabled={removeMutation.isPending}
                    >
                      {removingId === member.id ? "Confirm" : "Remove"}
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="p-5">
          <p className="text-sm text-text-muted">No team members yet.</p>
        </Card>
      )}
    </div>
  );
}
