"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/lib/api";
import { Card, Button } from "@/components/ui";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export default function OrgNewPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push("/login");
    }
  }, [isLoading, isAuthenticated, router]);

  // Auto-generate slug from name
  useEffect(() => {
    if (!slugEdited) {
      setSlug(slugify(name));
    }
  }, [name, slugEdited]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    setLoading(true);
    setError(null);
    try {
      await api.orgs.create({
        name: name.trim(),
        slug: slug.trim() || undefined,
      });
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create organization");
    } finally {
      setLoading(false);
    }
  }

  if (isLoading) {
    return (
      <Card className="px-6 py-12">
        <div className="flex items-center justify-center">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
        </div>
      </Card>
    );
  }

  return (
    <Card className="px-6 py-6 space-y-5 animate-fade-in">
      <div>
        <h2 className="text-lg font-semibold text-text-primary">Create your organization</h2>
        <p className="mt-1 text-sm text-text-muted">
          Organizations let you manage projects and collaborate with your team.
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-text-muted">
            Organization Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Acme Inc."
            required
            autoFocus
            className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/40 outline-none focus:border-teal-500/50 transition-colors"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-text-muted">
            Slug
          </label>
          <input
            type="text"
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setSlugEdited(true);
            }}
            placeholder="acme-inc"
            className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/40 outline-none focus:border-teal-500/50 transition-colors font-mono"
          />
          <p className="mt-1 text-[11px] text-text-muted/50">
            URL-friendly identifier. Auto-generated from the name.
          </p>
        </div>

        {error && (
          <p className="text-xs text-fennec-red-400">{error}</p>
        )}

        <Button type="submit" className="w-full" disabled={loading || !name.trim()}>
          {loading ? "Creating..." : "Create organization"}
        </Button>
      </form>
    </Card>
  );
}
