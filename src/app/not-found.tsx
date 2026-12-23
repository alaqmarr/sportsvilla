import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-dvh bg-sv-bg text-sv-text flex items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-sv-lg border border-sv-border bg-sv-surface p-8 sm:p-10 shadow-sv-xl text-center">
        <p className="text-sm font-mono font-semibold text-sv-brand tabular-nums mb-3">
          404
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-sv-text mb-3">
          Page not found
        </h1>
        <p className="text-sm text-sv-text-secondary leading-relaxed mb-8">
          The page you are looking for does not exist or may have been moved.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center rounded-sv-sm bg-sv-brand hover:bg-sv-brand-hover text-white px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-brand focus-visible:ring-offset-2 focus-visible:ring-offset-sv-surface"
          >
            Go to Dashboard
          </Link>
          <Link
            href="/play"
            className="w-full sm:w-auto inline-flex items-center justify-center rounded-sv-sm border border-sv-border bg-sv-surface-raised hover:bg-sv-surface-hover text-sv-text px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-brand focus-visible:ring-offset-2 focus-visible:ring-offset-sv-surface"
          >
            Open Play Portal
          </Link>
        </div>
      </div>
    </main>
  );
}
