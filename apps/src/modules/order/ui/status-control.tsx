"use client";

import { useActionState } from "react";
import { Button } from "@/ui";
import { changeOrderStatusAction, type AdminActionState } from "../application/admin-actions";
import type { OrderStatus } from "../domain/status";

const INITIAL: AdminActionState = {};

export interface StatusControlProps {
  orderId: string;
  number: string;
  current: OrderStatus;
  allowed: readonly OrderStatus[];
}

/** Only moves the machine permits are offered, so an invalid one cannot be sent. */
export function StatusControl({ orderId, number, current, allowed }: StatusControlProps) {
  const [state, action, pending] = useActionState(changeOrderStatusAction, INITIAL);

  if (allowed.length === 0) {
    return (
      <p className="text-sm text-[var(--content-muted)]">
        {current} is final — no further changes are possible.
      </p>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="number" value={number} />
      <div className="flex flex-wrap gap-2">
        {allowed.map((status) => (
          <Button
            key={status}
            type="submit"
            name="status"
            value={status}
            size="sm"
            variant={status === "cancelled" ? "critical" : "outline"}
            disabled={pending}
          >
            {status}
          </Button>
        ))}
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-[var(--color-critical)]">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
