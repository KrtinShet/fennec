"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { Button, Card } from "@/components/ui";

type Step = 1 | 2 | 3;

function StepIndicator({ current }: { current: Step }) {
  return (
    <div className="flex items-center justify-center gap-3 mb-8">
      {([1, 2, 3] as Step[]).map((s) => (
        <div key={s} className="flex items-center gap-3">
          <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition-all ${
            s === current
              ? "bg-fennec-red-500 text-white shadow-lg shadow-fennec-red-500/30"
              : s < current
                ? "bg-teal-500/20 text-teal-400"
                : "bg-bg-elevated text-text-muted"
          }`}>
            {s < current ? "\u2713" : s}
          </div>
          {s < 3 && <div className={`h-px w-8 ${s < current ? "bg-teal-500/40" : "bg-border-default"}`} />}
        </div>
      ))}
    </div>
  );
}

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [apiKey, setApiKey] = useState("");
  const [apiKeyValid, setApiKeyValid] = useState<boolean | null>(null);
  const [projectName, setProjectName] = useState("");
  const [repoPath, setRepoPath] = useState("");
  const [intent, setIntent] = useState("");
  const [newProjectId, setNewProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function validateApiKey(key: string) {
    const valid = key.startsWith("sk-ant-") && key.length > 20;
    setApiKeyValid(valid);
    return valid;
  }

  async function handleConnectRepo() {
    if (!projectName.trim() || !repoPath.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const project = await api.projects.create({ name: projectName.trim(), path: repoPath.trim() });
      void api.projects.scan(project.id);
      setNewProjectId(project.id);
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect repository");
    } finally {
      setLoading(false);
    }
  }

  function handleStartBuilding() {
    if (!newProjectId) return;
    if (intent.trim()) {
      router.push(`/projects/${newProjectId}/chat?message=${encodeURIComponent(intent.trim())}`);
    } else {
      router.push(`/projects/${newProjectId}`);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg-page px-4 py-12">
      {/* Logo */}
      <div className="mb-8 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-fennec-red-500 shadow-lg shadow-fennec-red-500/30">
          <span className="text-lg font-bold text-white">F</span>
        </div>
        <span className="text-xl font-semibold text-text-primary">fennec</span>
      </div>

      <div className="w-full max-w-md">
        <StepIndicator current={step} />

        {/* Step 1: API Key */}
        {step === 1 && (
          <Card className="px-6 py-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-text-primary">Connect your Claude API key</h2>
              <p className="mt-1 text-sm text-text-muted">Fennec uses Claude to power autonomous agents. Your key is stored locally.</p>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-text-muted">
                API Key
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => { setApiKey(e.target.value); setApiKeyValid(null); }}
                placeholder="sk-ant-..."
                className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/40 outline-none focus:border-teal-500/50 transition-colors font-mono"
              />
              {apiKeyValid === false && (
                <p className="mt-1.5 text-xs text-fennec-red-400">Must start with sk-ant- and be at least 20 characters</p>
              )}
              {apiKeyValid === true && (
                <p className="mt-1.5 text-xs text-teal-400">API key looks valid</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => validateApiKey(apiKey)}
              >
                Validate
              </Button>
              <Button
                size="sm"
                disabled={!apiKey.trim()}
                onClick={() => {
                  if (validateApiKey(apiKey)) {
                    localStorage.setItem("fennec_claude_api_key", apiKey);
                    setStep(2);
                  }
                }}
              >
                Next →
              </Button>
            </div>
          </Card>
        )}

        {/* Step 2: Connect Repo */}
        {step === 2 && (
          <Card className="px-6 py-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-text-primary">Connect a repository</h2>
              <p className="mt-1 text-sm text-text-muted">Point Fennec at a local Git repository to get started.</p>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-text-muted">Project Name</label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="My Project"
                autoFocus
                className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/40 outline-none focus:border-teal-500/50 transition-colors"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-text-muted">Repository Path</label>
              <input
                type="text"
                value={repoPath}
                onChange={(e) => setRepoPath(e.target.value)}
                placeholder="/Users/you/dev/my-project"
                className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/40 outline-none focus:border-teal-500/50 transition-colors font-mono"
              />
              <p className="mt-1 text-[11px] text-text-muted/50">Absolute path to your local repository directory</p>
            </div>
            {error && <p className="text-xs text-fennec-red-400">{error}</p>}
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={() => setStep(1)}>← Back</Button>
              <Button
                size="sm"
                disabled={loading || !projectName.trim() || !repoPath.trim()}
                onClick={() => void handleConnectRepo()}
              >
                {loading ? "Connecting..." : "Connect →"}
              </Button>
            </div>
          </Card>
        )}

        {/* Step 3: Intent */}
        {step === 3 && (
          <Card className="px-6 py-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-text-primary">What do you want to build?</h2>
              <p className="mt-1 text-sm text-text-muted">Describe your first task and Fennec will get to work. You can skip this and start from the dashboard.</p>
            </div>
            <textarea
              value={intent}
              onChange={(e) => setIntent(e.target.value)}
              placeholder="e.g. Add user authentication with JWT tokens and role-based access control"
              rows={4}
              className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/40 outline-none focus:border-teal-500/50 transition-colors resize-none"
              autoFocus
            />
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={handleStartBuilding}>
                {intent.trim() ? "Start building →" : "Go to dashboard →"}
              </Button>
            </div>
          </Card>
        )}

        <p className="mt-6 text-center text-xs text-text-muted/40">
          Fennec v0.1.0 — autonomous AI development platform
        </p>
      </div>
    </div>
  );
}
