"use client";

import { useAuth, usePermissions } from "@/hooks/use-auth";
import { useCurrentOrg, useOrgMembers } from "@/hooks/use-org";
import { Card, SectionHeader, Skeleton } from "@/components/ui";
import { redirect } from "next/navigation";

export default function OrganizationSettingsPage() {
  const { user } = useAuth();
  const { allowed: isAdmin } = usePermissions("admin");
  const { data: org, isLoading: orgLoading } = useCurrentOrg();
  const { data: members } = useOrgMembers(user?.orgId ?? "");

  if (!isAdmin) {
    redirect("/settings");
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-6">
      <SectionHeader title="Organization" />

      {orgLoading ? (
        <Card className="p-5 space-y-4">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-24" />
        </Card>
      ) : org ? (
        <Card className="p-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-text-muted uppercase tracking-wider font-medium">
                Name
              </span>
              <span className="text-sm font-medium text-text-primary">{org.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-text-muted uppercase tracking-wider font-medium">
                Slug
              </span>
              <span className="font-mono text-sm text-text-secondary">{org.slug}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-text-muted uppercase tracking-wider font-medium">
                Members
              </span>
              <span className="text-sm text-text-primary">{members?.length ?? 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-text-muted uppercase tracking-wider font-medium">
                Created
              </span>
              <span className="text-sm text-text-secondary">
                {new Date(org.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>
        </Card>
      ) : (
        <Card className="p-5">
          <p className="text-sm text-text-muted">No organization found.</p>
        </Card>
      )}
    </div>
  );
}
