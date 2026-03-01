export default function GlobalLoading() {
  return (
    <div className="flex flex-1 items-center justify-center bg-bg-page">
      <div className="flex items-center gap-3">
        <div className="h-2 w-2 rounded-full bg-teal-400 animate-pulse" />
        <span className="text-sm text-text-muted">Loading...</span>
      </div>
    </div>
  );
}
