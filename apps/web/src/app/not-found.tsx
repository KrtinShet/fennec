import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-1 items-center justify-center bg-bg-page">
      <div className="max-w-md space-y-4 text-center">
        <p className="font-mono text-5xl font-bold text-text-muted/20">404</p>
        <h2 className="text-lg font-semibold text-text-primary">Page not found</h2>
        <p className="text-sm text-text-muted">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <Link
          href="/"
          className="inline-block rounded-lg bg-bg-surface px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-bg-elevated"
        >
          Back to Mission Control
        </Link>
      </div>
    </div>
  );
}
