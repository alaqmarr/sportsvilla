"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Route error boundary:", error);
  }, [error]);

  return (
    <main className="min-h-dvh bg-sv-bg text-sv-text flex items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-sv-lg border border-sv-border bg-sv-surface p-8 sm:p-10 shadow-sv-xl text-center">
        <p className="text-sm font-mono font-semibold text-sv-error-text mb-3">
          Unexpected error
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-sv-text mb-3">
          Something went wrong
        </h1>
        <p className="text-sm text-sv-text-secondary leading-relaxed mb-6">
          An error interrupted this view. You can try loading it again or return to the dashboard.
        </p>
        {error.digest && (
          <p className="text-xs font-mono text-sv-text-muted bg-sv-bg border border-sv-border rounded-sv-sm px-3 py-2 mb-6 inline-block">
            Ref: {error.digest}
          </p>
        )}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="w-full sm:w-auto inline-flex items-center justify-center rounded-sv-sm bg-sv-brand hover:bg-sv-brand-hover text-white px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-brand focus-visible:ring-offset-2 focus-visible:ring-offset-sv-surface"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center rounded-sv-sm border border-sv-border bg-sv-surface-raised hover:bg-sv-surface-hover text-sv-text px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-brand focus-visible:ring-offset-2 focus-visible:ring-offset-sv-surface"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
