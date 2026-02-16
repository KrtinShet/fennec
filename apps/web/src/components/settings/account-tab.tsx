"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Github, Monitor, Trash2, Loader2, LogOut } from "lucide-react";
import {
  useSession,
  useUpdateProfile,
  useChangePassword,
  useListSessions,
  useRevokeSession,
  useRevokeAllSessions,
  useDeleteAccount,
  useLinkSocial,
} from "@/api/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";

function SectionHeader({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="space-y-1">
      <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
      {description && (
        <p className="text-[11px] text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
      {children}
    </label>
  );
}

export function AccountTab() {
  const router = useRouter();
  const { data: session, isPending } = useSession();

  const [name, setName] = useState("");
  const updateProfile = useUpdateProfile();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const changePassword = useChangePassword();

  const { data: sessions = [], isLoading: loadingSessions } = useListSessions();
  const revokeSession = useRevokeSession();
  const revokeAll = useRevokeAllSessions();

  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const deleteAccount = useDeleteAccount();

  const linkSocial = useLinkSocial();

  /* eslint-disable react-hooks/set-state-in-effect -- syncing form state from session */
  useEffect(() => {
    if (session?.user) {
      setName(session.user.name ?? "");
    }
  }, [session?.user]);
  /* eslint-enable react-hooks/set-state-in-effect */

  function handleChangePassword() {
    if (newPassword !== confirmPassword) {
      toast({ title: "Passwords do not match" });
      return;
    }
    if (newPassword.length < 8) {
      toast({ title: "Password must be at least 8 characters" });
      return;
    }
    changePassword.mutate(
      { currentPassword, newPassword, revokeOtherSessions: false },
      {
        onSuccess: () => {
          toast({ title: "Password changed" });
          setCurrentPassword("");
          setNewPassword("");
          setConfirmPassword("");
        },
        onError: () =>
          toast({
            title: "Failed to change password. Check your current password.",
          }),
      },
    );
  }

  function handleDeleteAccount() {
    if (deleteConfirm !== "DELETE") return;
    deleteAccount.mutate(undefined, {
      onSuccess: () => router.push("/login"),
      onError: () => toast({ title: "Failed to delete account" }),
    });
  }

  if (isPending) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const user = session?.user;
  if (!user) return null;
  const currentSessionToken = session?.session?.token;

  return (
    <div className="space-y-6">
      {/* Profile */}
      <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
        <SectionHeader
          title="Profile"
          description="Your personal account information."
        />
        <div className="space-y-3">
          <div className="space-y-2">
            <FieldLabel>Name</FieldLabel>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="border-border/50 bg-card max-w-sm"
            />
          </div>
          <div className="space-y-2">
            <FieldLabel>Email</FieldLabel>
            <Input
              value={user.email}
              disabled
              className="border-border/50 bg-card max-w-sm opacity-60"
            />
            <p className="text-[10px] text-muted-foreground">
              Email cannot be changed.
            </p>
          </div>
          <Button
            size="sm"
            className="text-xs"
            onClick={() =>
              updateProfile.mutate(
                { name },
                {
                  onSuccess: () => toast({ title: "Profile updated" }),
                  onError: () => toast({ title: "Failed to update profile" }),
                },
              )
            }
            disabled={updateProfile.isPending || name === (user.name ?? "")}
          >
            {updateProfile.isPending && (
              <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
            )}
            Save Profile
          </Button>
        </div>
      </div>

      {/* Change Password */}
      <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
        <SectionHeader
          title="Change Password"
          description="Update your account password."
        />
        <div className="space-y-3 max-w-sm">
          <div className="space-y-2">
            <FieldLabel>Current Password</FieldLabel>
            <Input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="border-border/50 bg-card"
            />
          </div>
          <div className="space-y-2">
            <FieldLabel>New Password</FieldLabel>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="border-border/50 bg-card"
            />
          </div>
          <div className="space-y-2">
            <FieldLabel>Confirm New Password</FieldLabel>
            <Input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="border-border/50 bg-card"
            />
          </div>
          <Button
            size="sm"
            className="text-xs"
            onClick={handleChangePassword}
            disabled={
              changePassword.isPending ||
              !currentPassword ||
              !newPassword ||
              !confirmPassword
            }
          >
            {changePassword.isPending && (
              <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
            )}
            Change Password
          </Button>
        </div>
      </div>

      {/* Connected Accounts */}
      <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
        <SectionHeader
          title="Connected Accounts"
          description="Manage linked OAuth providers."
        />
        <div className="flex items-center justify-between rounded-lg border border-border/30 bg-card/50 px-4 py-3">
          <div className="flex items-center gap-3">
            <Github className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs font-medium">GitHub</p>
              <p className="text-[11px] text-muted-foreground">
                {user.image ? "Connected" : "Not connected"}
              </p>
            </div>
          </div>
          {!user.image ? (
            <Button
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={() =>
                linkSocial.mutate({
                  provider: "github",
                  callbackURL: `${window.location.origin}/settings`,
                })
              }
            >
              Connect
            </Button>
          ) : (
            <span className="text-[11px] text-green-500 font-medium">
              Linked
            </span>
          )}
        </div>
      </div>

      {/* Active Sessions */}
      <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <SectionHeader
            title="Active Sessions"
            description="Devices where you are currently signed in."
          />
          <Button
            variant="outline"
            size="sm"
            className="text-xs"
            onClick={() =>
              revokeAll.mutate(undefined, {
                onSuccess: () => toast({ title: "All other sessions revoked" }),
                onError: () => toast({ title: "Failed to revoke sessions" }),
              })
            }
          >
            <LogOut className="mr-1.5 h-3 w-3" />
            Revoke All
          </Button>
        </div>
        {loadingSessions ? (
          <div className="flex items-center justify-center py-4">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        ) : sessions.length === 0 ? (
          <p className="text-xs text-muted-foreground/60 py-2">
            No active sessions found.
          </p>
        ) : (
          <div className="space-y-2">
            {(
              sessions as Array<{
                id: string;
                token: string;
                userAgent?: string | null;
                ipAddress?: string | null;
                updatedAt: Date;
              }>
            ).map((s) => {
              const isCurrent = s.token === currentSessionToken;
              const ua = s.userAgent ?? "Unknown device";
              const browser = ua.includes("Chrome")
                ? "Chrome"
                : ua.includes("Firefox")
                  ? "Firefox"
                  : ua.includes("Safari")
                    ? "Safari"
                    : "Unknown browser";
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-lg border border-border/30 bg-card/50 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <Monitor className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div>
                      <p className="text-xs font-medium">
                        {browser}
                        {isCurrent && (
                          <span className="ml-2 text-[10px] text-green-500 font-medium">
                            Current
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {s.ipAddress ?? "Unknown IP"} &middot; Last active{" "}
                        {new Date(s.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  {!isCurrent && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs text-destructive hover:text-destructive"
                      onClick={() =>
                        revokeSession.mutate(s.token, {
                          onSuccess: () => toast({ title: "Session revoked" }),
                          onError: () =>
                            toast({ title: "Failed to revoke session" }),
                        })
                      }
                      disabled={revokeSession.isPending}
                    >
                      {revokeSession.isPending ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        "Revoke"
                      )}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Danger Zone */}
      <div className="rounded-lg border border-destructive/30 bg-card p-5 space-y-4">
        <SectionHeader
          title="Danger Zone"
          description="Irreversible actions on your account."
        />
        <Separator className="bg-border/30" />
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <p className="text-xs font-medium text-destructive">
              Delete Account
            </p>
            <p className="text-[11px] text-muted-foreground">
              Permanently delete your account and all associated data.
            </p>
          </div>
          <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <DialogTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="text-xs text-destructive border-destructive/30 hover:bg-destructive/10"
              >
                <Trash2 className="mr-1.5 h-3 w-3" />
                Delete Account
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Delete Account</DialogTitle>
                <DialogDescription>
                  This action cannot be undone. All your data, workspaces, and
                  projects will be permanently deleted.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 py-2">
                <p className="text-xs text-muted-foreground">
                  Type{" "}
                  <span className="font-mono font-semibold text-foreground">
                    DELETE
                  </span>{" "}
                  to confirm.
                </p>
                <Input
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  placeholder="DELETE"
                  className="border-border/50 bg-card font-mono"
                />
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setDeleteDialogOpen(false);
                    setDeleteConfirm("");
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleDeleteAccount}
                  disabled={
                    deleteConfirm !== "DELETE" || deleteAccount.isPending
                  }
                >
                  {deleteAccount.isPending && (
                    <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                  )}
                  Delete Account
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  );
}
