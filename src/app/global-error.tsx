"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" style={{ colorScheme: "dark" }}>
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          backgroundColor: "#0b0d13",
          color: "#f8fafc",
          fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "512px",
            backgroundColor: "#161923",
            border: "1px solid #2a2d3e",
            borderRadius: "16px",
            padding: "40px 32px",
            textAlign: "center",
          }}
        >
          <p style={{ color: "#f87171", fontSize: "13px", fontWeight: 600, marginBottom: "12px" }}>
            Application error
          </p>
          <h1 style={{ fontSize: "24px", fontWeight: 700, marginBottom: "12px" }}>
            Unable to load Sportsvilla
          </h1>
          <p style={{ color: "#94a3b8", fontSize: "14px", lineHeight: 1.6, marginBottom: "28px" }}>
            A critical error occurred while rendering this page. Reload or return home to continue.
          </p>
          {error.digest && (
            <p
              style={{
                color: "#64748b",
                fontSize: "12px",
                fontFamily: "ui-monospace, monospace",
                marginBottom: "24px",
              }}
            >
              Ref: {error.digest}
            </p>
          )}
          <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                backgroundColor: "#f97316",
                color: "#ffffff",
                border: "none",
                borderRadius: "8px",
                padding: "10px 20px",
                fontSize: "14px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Reload Page
            </button>
            <a
              href="/"
              style={{
                backgroundColor: "#1f2333",
                color: "#f8fafc",
                border: "1px solid #2a2d3e",
                borderRadius: "8px",
                padding: "10px 20px",
                fontSize: "14px",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Go Home
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
