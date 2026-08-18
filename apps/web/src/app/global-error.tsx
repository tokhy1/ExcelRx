"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <main style={{ minHeight: "100vh", padding: "64px 24px", fontFamily: "system-ui, sans-serif" }}>
          <div style={{ maxWidth: 560, margin: "0 auto", textAlign: "center" }}>
            <p style={{ color: "#0f766e", fontSize: 14, fontWeight: 700, letterSpacing: "0.08em", marginBottom: 12 }}>
              500
            </p>
            <h1 style={{ fontSize: 32, lineHeight: 1.2, marginBottom: 16 }}>Something went wrong</h1>
            <p style={{ color: "#475569", marginBottom: 28 }}>
              The page could not be loaded. Please try again.
            </p>
            <button
              type="button"
              onClick={reset}
              style={{
                border: 0,
                borderRadius: 8,
                background: "#0f766e",
                color: "#fff",
                cursor: "pointer",
                fontWeight: 700,
                padding: "12px 18px",
              }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
