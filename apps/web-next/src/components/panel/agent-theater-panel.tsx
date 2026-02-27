"use client";

export function AgentTheaterPanel(props: Record<string, unknown>) {
  const sessionId = props.sessionId as string | undefined;

  return (
    <div className="flex flex-col gap-4 p-5">
      <div>
        <h3 className="text-sm font-semibold text-cream-100">Agent Theater</h3>
        {sessionId && (
          <span className="text-[10px] text-cream-500 font-mono">Session: {sessionId}</span>
        )}
      </div>
      <div className="flex items-center justify-center py-12 text-sm text-cream-500">
        {sessionId ? "Agent monitoring coming soon" : "No agent selected"}
      </div>
    </div>
  );
}
