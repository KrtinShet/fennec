"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/use-auth";
import { getStoredToken } from "@/lib/api";
import { Card, Button } from "@/components/ui";

const BASE_URL = process.env.NEXT_PUBLIC_DAEMON_URL ?? "http://localhost:4567";

interface InviteDetails {
  orgName: string;
  orgSlug: string;
  role: string;
  inviterName: string;
  email: string;
}

export default function InviteAcceptPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading, register } = useAuth();

  const [invite, setInvite] = useState<InviteDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);

  // Registration form state (shown when user is not logged in)
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [regError, setRegError] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);

  // Fetch invite details
  useEffect(() => {
    async function fetchInvite() {
      try {
        const res = await fetch(`${BASE_URL}/api/invites/${params.token}`, {
          credentials: "include",
        });
        if (!res.ok) {
          const body = await res.text().catch(() => "");
          throw new Error(res.status === 404 ? "Invite not found or expired" : `Failed to load invite: ${body}`);
        }
        const data = (await res.json()) as InviteDetails;
        setInvite(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load invite");
      } finally {
        setLoading(false);
      }
    }

    void fetchInvite();
  }, [params.token]);

  async function handleAccept() {
    setAccepting(true);
    setError(null);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("fennec_token") : null;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`${BASE_URL}/api/invites/${params.token}/accept`, {
        method: "POST",
        headers,
        credentials: "include",
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`Failed to accept invite: ${body}`);
      }
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to accept invite");
    } finally {
      setAccepting(false);
    }
  }

  function handleDecline() {
    router.push("/login");
  }

  async function handleRegisterAndAccept(e: FormEvent) {
    e.preventDefault();
    if (!invite) return;

    if (password !== confirmPassword) {
      setRegError("Passwords do not match");
      return;
    }
    if (password.length < 8) {
      setRegError("Password must be at least 8 characters");
      return;
    }

    setRegistering(true);
    setRegError(null);
    try {
      await register(invite.email, password, name.trim());
      // Sync token to cookie so Next.js middleware can detect auth state
      const token = getStoredToken();
      if (token) {
        document.cookie = `fennec_token=${token}; path=/; max-age=${60 * 60 * 24 * 7}; samesite=lax`;
      }
      // Now accept the invite
      await handleAccept();
    } catch (err) {
      setRegError(err instanceof Error ? err.message : "Registration failed");
      setRegistering(false);
    }
  }

  if (loading || authLoading) {
    return (
      <Card className="px-6 py-12">
        <div className="flex items-center justify-center">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
        </div>
      </Card>
    );
  }

  if (error && !invite) {
    return (
      <Card className="px-6 py-6 space-y-4 animate-fade-in">
        <div className="text-center">
          <h2 className="text-lg font-semibold text-text-primary">Invalid Invite</h2>
          <p className="mt-2 text-sm text-text-muted">{error}</p>
        </div>
        <div className="flex justify-center">
          <Link href="/login">
            <Button variant="secondary" size="sm">Go to login</Button>
          </Link>
        </div>
      </Card>
    );
  }

  if (!invite) return null;

  // User is logged in — show accept/decline
  if (isAuthenticated) {
    return (
      <Card className="px-6 py-6 space-y-5 animate-fade-in">
        <div className="text-center">
          <h2 className="text-lg font-semibold text-text-primary">You&apos;ve been invited</h2>
          <p className="mt-2 text-sm text-text-muted">
            <span className="font-medium text-text-secondary">{invite.inviterName}</span> invited you to join{" "}
            <span className="font-medium text-text-secondary">{invite.orgName}</span> as{" "}
            <span className="inline-flex items-center rounded-md bg-teal-500/10 px-1.5 py-0.5 text-xs font-medium text-teal-500">
              {invite.role}
            </span>
          </p>
        </div>

        {error && (
          <p className="text-center text-xs text-fennec-red-400">{error}</p>
        )}

        <div className="flex gap-3">
          <Button
            variant="ghost"
            className="flex-1"
            onClick={handleDecline}
          >
            Decline
          </Button>
          <Button
            className="flex-1"
            disabled={accepting}
            onClick={() => void handleAccept()}
          >
            {accepting ? "Accepting..." : "Accept invite"}
          </Button>
        </div>
      </Card>
    );
  }

  // User is NOT logged in — show register form first
  return (
    <Card className="px-6 py-6 space-y-5 animate-fade-in">
      <div className="text-center">
        <h2 className="text-lg font-semibold text-text-primary">You&apos;ve been invited</h2>
        <p className="mt-2 text-sm text-text-muted">
          Join <span className="font-medium text-text-secondary">{invite.orgName}</span> as{" "}
          <span className="inline-flex items-center rounded-md bg-teal-500/10 px-1.5 py-0.5 text-xs font-medium text-teal-500">
            {invite.role}
          </span>
        </p>
        <p className="mt-2 text-sm text-text-muted">
          Create an account to accept.
        </p>
      </div>

      <form onSubmit={(e) => void handleRegisterAndAccept(e)} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-text-muted">
            Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            required
            autoFocus
            autoComplete="name"
            className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/40 outline-none focus:border-teal-500/50 transition-colors"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-text-muted">
            Email
          </label>
          <input
            type="email"
            value={invite.email}
            disabled
            className="w-full rounded-lg border border-border-default bg-bg-elevated px-3 py-2 text-sm text-text-muted outline-none cursor-not-allowed"
          />
          <p className="mt-1 text-[11px] text-text-muted/50">
            Set by the invitation.
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-text-muted">
            Password
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            required
            autoComplete="new-password"
            className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/40 outline-none focus:border-teal-500/50 transition-colors"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-text-muted">
            Confirm Password
          </label>
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Repeat your password"
            required
            autoComplete="new-password"
            className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/40 outline-none focus:border-teal-500/50 transition-colors"
          />
        </div>

        {regError && (
          <p className="text-xs text-fennec-red-400">{regError}</p>
        )}

        <Button
          type="submit"
          className="w-full"
          disabled={registering || !name.trim() || !password || !confirmPassword}
        >
          {registering ? "Creating account..." : "Create account & accept"}
        </Button>
      </form>

      <p className="text-center text-sm text-text-muted">
        Already have an account?{" "}
        <Link href="/login" className="text-teal-500 hover:text-teal-400 transition-colors">
          Sign in
        </Link>
      </p>
    </Card>
  );
}
