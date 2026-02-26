import { useCallback, useEffect, useState } from "react";

interface Settings {
  daemonUrl: string;
  maxConcurrentAgents: number;
  stuckTimeoutMinutes: number;
  density: "compact" | "comfortable";
}

const STORAGE_KEY = "fennec-settings";

const DEFAULTS: Settings = {
  daemonUrl: "http://localhost:4567",
  maxConcurrentAgents: 2,
  stuckTimeoutMinutes: 30,
  density: "comfortable",
};

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Settings>;
      return { ...DEFAULTS, ...parsed };
    }
  } catch {
    // ignore corrupt storage
  }
  return { ...DEFAULTS };
}

function saveSettings(settings: Settings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

type FeedbackState = { type: "success" | "error"; message: string } | null;

export function SettingsView() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => {
    if (feedback) {
      const id = setTimeout(() => setFeedback(null), 3000);
      return () => clearTimeout(id);
    }
  }, [feedback]);

  const handleSave = useCallback(() => {
    // Validate daemon URL
    try {
      new URL(settings.daemonUrl);
    } catch {
      setFeedback({ type: "error", message: "Invalid daemon URL" });
      return;
    }

    if (settings.maxConcurrentAgents < 1 || settings.maxConcurrentAgents > 6) {
      setFeedback({ type: "error", message: "Max concurrent agents must be between 1 and 6" });
      return;
    }

    if (settings.stuckTimeoutMinutes < 1 || settings.stuckTimeoutMinutes > 240) {
      setFeedback({ type: "error", message: "Stuck timeout must be between 1 and 240 minutes" });
      return;
    }

    saveSettings(settings);
    setFeedback({ type: "success", message: "Settings saved" });
  }, [settings]);

  const handleReset = useCallback(() => {
    setSettings({ ...DEFAULTS });
    saveSettings(DEFAULTS);
    setFeedback({ type: "success", message: "Settings reset to defaults" });
  }, []);

  const update = useCallback(<K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  return (
    <div className="flex flex-1 flex-col overflow-auto">
      <div className="mx-auto w-full max-w-2xl space-y-6 p-6">
        {/* Feedback banner */}
        {feedback && (
          <div
            className={`rounded-md px-3 py-2 text-sm ${
              feedback.type === "success"
                ? "border border-green-800 bg-green-950 text-green-300"
                : "border border-red-800 bg-red-950 text-red-300"
            }`}
          >
            {feedback.message}
          </div>
        )}

        {/* Connection */}
        <Section title="Connection">
          <Field label="Daemon URL">
            <input
              type="text"
              value={settings.daemonUrl}
              onChange={(e) => update("daemonUrl", e.target.value)}
              placeholder="http://localhost:4567"
              className="w-full rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-sm text-zinc-200 placeholder-zinc-600 outline-none focus:border-amber-600"
            />
            <p className="mt-1 text-xs text-zinc-600">
              The URL where the Fennec daemon is running
            </p>
          </Field>
        </Section>

        {/* Agents */}
        <Section title="Agents">
          <Field label="Max Concurrent Agents">
            <input
              type="number"
              min={1}
              max={6}
              value={settings.maxConcurrentAgents}
              onChange={(e) => update("maxConcurrentAgents", Math.max(1, Math.min(6, Number(e.target.value) || 1)))}
              className="w-32 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-sm text-zinc-200 outline-none focus:border-amber-600"
            />
            <p className="mt-1 text-xs text-zinc-600">
              Maximum number of agents that can run simultaneously (1-6)
            </p>
          </Field>

          <Field label="Stuck Timeout (minutes)">
            <input
              type="number"
              min={1}
              max={240}
              value={settings.stuckTimeoutMinutes}
              onChange={(e) => update("stuckTimeoutMinutes", Math.max(1, Math.min(240, Number(e.target.value) || 1)))}
              className="w-32 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-sm text-zinc-200 outline-none focus:border-amber-600"
            />
            <p className="mt-1 text-xs text-zinc-600">
              Kill agents that have been idle longer than this duration
            </p>
          </Field>
        </Section>

        {/* Display */}
        <Section title="Display">
          <Field label="Density">
            <div className="flex gap-2">
              {(["compact", "comfortable"] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => update("density", d)}
                  className={`rounded px-3 py-1.5 text-sm capitalize transition-colors ${
                    settings.density === d
                      ? "bg-amber-600 text-white"
                      : "border border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-zinc-600">
              Controls spacing in list views and cards
            </p>
          </Field>
        </Section>

        {/* Actions */}
        <div className="flex items-center gap-3 border-t border-zinc-800 pt-4">
          <button
            onClick={handleSave}
            className="rounded bg-amber-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-500"
          >
            Save Settings
          </button>
          <button
            onClick={handleReset}
            className="rounded border border-zinc-700 px-4 py-2 text-sm text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
          >
            Reset to Defaults
          </button>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/50">
      <div className="border-b border-zinc-800 px-4 py-3">
        <h2 className="text-sm font-medium text-zinc-200">{title}</h2>
      </div>
      <div className="space-y-4 p-4">{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-zinc-400">
        {label}
      </label>
      {children}
    </div>
  );
}
