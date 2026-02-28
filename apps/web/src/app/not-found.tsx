import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-1 items-center justify-center bg-charcoal-500">
      <div className="max-w-md space-y-4 text-center">
        <p className="font-mono text-5xl font-bold text-cream-500/20">404</p>
        <h2 className="text-lg font-semibold text-cream-100">Page not found</h2>
        <p className="text-sm text-cream-500">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <Link
          href="/"
          className="inline-block rounded-lg bg-charcoal-200 px-4 py-2 text-sm font-medium text-cream-200 transition-colors hover:bg-charcoal-100"
        >
          Back to Mission Control
        </Link>
      </div>
    </div>
  );
}
