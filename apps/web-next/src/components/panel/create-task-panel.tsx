"use client";

export function CreateTaskPanel(props: Record<string, unknown>) {
  const projectId = props.projectId as string | undefined;

  return (
    <div className="flex flex-col gap-4 p-5">
      <div>
        <h3 className="text-sm font-semibold text-cream-100">Create Task</h3>
        {projectId && (
          <span className="text-[10px] text-cream-500 font-mono">Project: {projectId}</span>
        )}
      </div>
      <div className="flex items-center justify-center py-12 text-sm text-cream-500">
        Task creation form coming soon
      </div>
    </div>
  );
}
