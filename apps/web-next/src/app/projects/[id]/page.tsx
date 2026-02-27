export default function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  void params;
  return (
    <div className="p-6">
      <h1 className="text-lg font-semibold text-cream-100">Project Cockpit</h1>
      <p className="mt-2 text-sm text-cream-500">
        Project cockpit view will be implemented in Epic 03.
      </p>
    </div>
  );
}
