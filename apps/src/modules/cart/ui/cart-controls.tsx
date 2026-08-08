"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, X } from "lucide-react";
import { removeFromCartAction, setQuantityAction } from "../application/actions";

function useCartMutation() {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const run = (action: () => Promise<unknown>): void => {
    startTransition(async () => {
      await action();
      router.refresh();
    });
  };
  return { pending, run };
}

export function QuantityStepper({
  cartItemId,
  quantity,
  max,
  label
}: {
  cartItemId: string;
  quantity: number;
  max: number;
  label: string;
}) {
  const { pending, run } = useCartMutation();

  const change = (next: number): void => {
    if (next < 1 || next > max) return;
    run(() => {
      const data = new FormData();
      data.set("cartItemId", cartItemId);
      data.set("quantity", String(next));
      return setQuantityAction(data);
    });
  };

  return (
    <div
      className="flex items-center rounded-md border border-[var(--line-strong)]"
      aria-label={label}
    >
      <button
        type="button"
        onClick={() => change(quantity - 1)}
        disabled={pending || quantity <= 1}
        aria-label="Decrease"
        className="flex size-8 items-center justify-center text-[var(--content-muted)] disabled:opacity-40"
      >
        <Minus className="size-3.5" />
      </button>
      <span className="w-8 text-center text-sm tabular-nums">{quantity}</span>
      <button
        type="button"
        onClick={() => change(quantity + 1)}
        disabled={pending || quantity >= max}
        aria-label="Increase"
        className="flex size-8 items-center justify-center text-[var(--content-muted)] disabled:opacity-40"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

export function RemoveButton({ cartItemId, label }: { cartItemId: string; label: string }) {
  const { pending, run } = useCartMutation();
  return (
    <button
      type="button"
      aria-label={label}
      disabled={pending}
      onClick={() =>
        run(() => {
          const data = new FormData();
          data.set("cartItemId", cartItemId);
          return removeFromCartAction(data);
        })
      }
      className="flex size-8 items-center justify-center rounded-md text-[var(--content-subtle)] hover:bg-[var(--surface-sunken)] hover:text-[var(--content)] disabled:opacity-40"
    >
      <X className="size-4" />
    </button>
  );
}
