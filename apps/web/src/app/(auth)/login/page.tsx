"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/use-auth";
import { getStoredToken } from "@/lib/api";
import { Card, Button } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return;

    setLoading(true);
    setError(null);
    try {
      await login(email.trim(), password);
      // Sync token to cookie so Next.js middleware can detect auth state
      const token = getStoredToken();
      if (token) {
        document.cookie = `fennec_token=${token}; path=/; max-age=${60 * 60 * 24 * 7}; samesite=lax`;
      }
      const from = new URLSearchParams(window.location.search).get("from");
      router.push(from ?? "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="px-6 py-6 space-y-5 animate-fade-in">
      <div>
        <h2 className="text-lg font-semibold text-text-primary">Sign in</h2>
        <p className="mt-1 text-sm text-text-muted">
          Enter your credentials to continue.
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-text-muted">
            Email
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            required
            autoFocus
            autoComplete="email"
            className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/40 outline-none focus:border-teal-500/50 transition-colors"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-text-muted">
            Password
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            required
            autoComplete="current-password"
            className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/40 outline-none focus:border-teal-500/50 transition-colors"
          />
        </div>

        {error && (
          <p className="text-xs text-fennec-red-400">{error}</p>
        )}

        <Button type="submit" className="w-full" disabled={loading || !email.trim() || !password}>
          {loading ? "Signing in..." : "Sign in"}
        </Button>
      </form>

      <p className="text-center text-sm text-text-muted">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="text-teal-500 hover:text-teal-400 transition-colors">
          Create one
        </Link>
      </p>
    </Card>
  );
}
