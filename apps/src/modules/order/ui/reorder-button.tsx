"use client";

import Link from "next/link";
import { useActionState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/ui";
import { reorderAction, type ReorderResult } from "../application/reorder-action";

const INITIAL: ReorderResult = { ok: false, added: 0, skipped: [] };

export function ReorderButton({ number, label }: { number: string; label: string }) {
  const [state, action, pending] = useActionState(reorderAction, INITIAL);

  return (
    <div className="flex flex-col gap-1.5">
      <form action={action}>
        <input type="hidden" name="number" value={number} />
        <Button type="submit" size="sm" variant="outline" disabled={pending}>
          <RotateCcw />
          {label}
        </Button>
      </form>

      {state.error ? (
        <p role="alert" className="text-2xs text-[var(--color-critical)]">
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p role="status" className="text-2xs text-[var(--color-positive)]">
          {state.added} added ·{" "}
          <Link href="/cart" className="underline underline-offset-2">
            open cart
          </Link>
        </p>
      ) : null}
      {state.skipped.length > 0 ? (
        <p className="text-2xs text-[var(--content-muted)]">Skipped: {state.skipped.join(", ")}</p>
      ) : null}
    </div>
  );
}
