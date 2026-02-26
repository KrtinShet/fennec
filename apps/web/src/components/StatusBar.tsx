import { usePolling } from "../hooks/use-polling.js";
import { api } from "../lib/api.js";

export function StatusBar({ connected }: { connected: boolean }) {
  const { data: health } = usePolling(() => api.health(), 10_000);

  return (
    <div className="flex h-8 items-center gap-4 border-t border-zinc-800 bg-zinc-950 px-4 text-xs text-zinc-500">
      <span className="flex items-center gap-1.5">
        <span
          className={`inline-block h-2 w-2 rounded-full ${connected ? "bg-emerald-500" : "bg-red-500"}`}
        />
        {connected ? "Connected" : "Disconnected"}
      </span>

      <span className="border-l border-zinc-800 pl-4">
        Agents: {health?.activeAgents ?? 0}
      </span>

      {health && (
        <span className="border-l border-zinc-800 pl-4">
          PID {health.pid}
        </span>
      )}

      <span className="ml-auto text-zinc-600">fennec v0.1.0</span>
    </div>
  );
}
