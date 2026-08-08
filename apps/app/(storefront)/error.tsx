"use client";

import { useEffect } from "react";
import { Button } from "@/ui";

export default function StorefrontError({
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
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col justify-center px-4 py-20 sm:px-6">
      <h1 className="text-3xl tracking-tightest">Something broke</h1>
      <p className="prose-measure mt-3 text-sm text-[var(--content-muted)]">
        This part of the shop failed to load. Nothing in your cart was lost.
      </p>
      {error.digest ? (
        <p className="mt-2 font-mono text-2xs text-[var(--content-subtle)]">{error.digest}</p>
      ) : null}
      <Button onClick={reset} className="mt-8 w-fit">
        Try again
      </Button>
    </div>
  );
}
