"use client";

import { useEffect } from "react";

/** Last-resort boundary: the root layout has failed, so this renders its own document. */
export default function GlobalError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
          background: "#1c1c1b",
          color: "#f2f2f0",
          display: "flex",
          minHeight: "100vh",
          alignItems: "center",
          justifyContent: "center",
          margin: 0,
          padding: "2rem"
        }}
      >
        <div style={{ maxWidth: "32rem" }}>
          <p style={{ fontSize: "0.6875rem", letterSpacing: "0.2em", textTransform: "uppercase" }}>
            Resonant
          </p>
          <h1 style={{ fontSize: "1.75rem", margin: "0.75rem 0 0" }}>Something broke</h1>
          <p style={{ color: "#a3a3a0", lineHeight: 1.6 }}>
            The page could not be rendered. Reloading usually clears it; if it does not, the
            reference below helps us find the cause.
          </p>
          {error.digest ? (
            <p
              style={{
                fontFamily: "ui-monospace, monospace",
                fontSize: "0.75rem",
                color: "#7a7a78"
              }}
            >
              {error.digest}
            </p>
          ) : null}
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: "1.5rem",
              padding: "0.625rem 1.25rem",
              borderRadius: "0.375rem",
              border: "none",
              background: "#c79a5b",
              color: "#1c1c1b",
              fontSize: "0.875rem",
              cursor: "pointer"
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
