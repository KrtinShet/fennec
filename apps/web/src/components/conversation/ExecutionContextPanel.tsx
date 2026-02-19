"use client";

import {
  useGetExecutionContexts,
  useCreateExecutionContext,
} from "@/api/execution-context";
import type { ExecutionContext, ExecutionContextStatus } from "@/types/chat";

// ---------------------------------------------------------------------------
// Status badge
// ---------------------------------------------------------------------------

const STATUS_STYLES: Record<
  ExecutionContextStatus,
  { bg: string; text: string; label: string }
> = {
  idle: { bg: "bg-zinc-700", text: "text-zinc-300", label: "Idle" },
  provisioning: {
    bg: "bg-yellow-900/40",
    text: "text-yellow-400",
    label: "Provisioning",
  },
  booting: {
    bg: "bg-yellow-900/40",
    text: "text-yellow-400",
    label: "Booting",
  },
  running: { bg: "bg-[#FF6B2B]/20", text: "text-[#FF6B2B]", label: "Running" },
  waiting: { bg: "bg-blue-900/40", text: "text-blue-400", label: "Waiting" },
  complete: {
    bg: "bg-green-900/40",
    text: "text-green-400",
    label: "Complete",
  },
  error: { bg: "bg-red-900/40", text: "text-red-400", label: "Error" },
  archived: { bg: "bg-zinc-800", text: "text-zinc-500", label: "Archived" },
};

function StatusBadge({ status }: { status: ExecutionContextStatus }) {
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.idle;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${style.bg} ${style.text}`}
    >
      {style.label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Context card
// ---------------------------------------------------------------------------

function ContextCard({ ctx }: { ctx: ExecutionContext }) {
  const providerLabel = ctx.sandboxProvider ?? "none";
  const startedAt = new Date(ctx.createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3">
      <div className="flex items-center gap-3">
        <StatusBadge status={ctx.status} />
        <span className="text-sm text-zinc-400">{providerLabel}</span>
        {ctx.featureBranch && (
          <span className="text-xs text-zinc-500 font-mono">
            {ctx.featureBranch}
          </span>
        )}
      </div>
      <span className="text-xs text-zinc-500">{startedAt}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------

interface ExecutionContextPanelProps {
  conversationId: string;
}

export function ExecutionContextPanel({
  conversationId,
}: ExecutionContextPanelProps) {
  const {
    executionContexts,
    executionContextsLoading,
    executionContextsEmpty,
  } = useGetExecutionContexts(conversationId);

  const createCtx = useCreateExecutionContext(conversationId);

  if (executionContextsLoading) {
    return (
      <div className="flex items-center justify-center py-8 text-sm text-zinc-500">
        Loading execution contexts...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-zinc-300">
          Execution Contexts
        </h3>
        <button
          type="button"
          className="rounded-md bg-[#FF6B2B]/10 px-3 py-1.5 text-xs font-medium text-[#FF6B2B] hover:bg-[#FF6B2B]/20 transition-colors disabled:opacity-50"
          disabled={createCtx.isPending}
          onClick={() => createCtx.mutate({ role: "parallel" })}
        >
          {createCtx.isPending ? "Creating..." : "+ Add parallel agent"}
        </button>
      </div>

      {executionContextsEmpty ? (
        <div className="rounded-lg border border-dashed border-zinc-800 px-4 py-6 text-center text-sm text-zinc-500">
          No execution contexts yet. Start a conversation to provision one
          automatically.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {executionContexts.map((ctx) => (
            <ContextCard key={ctx.id} ctx={ctx} />
          ))}
        </div>
      )}
    </div>
  );
}
