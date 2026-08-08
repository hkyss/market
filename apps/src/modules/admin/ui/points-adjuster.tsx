"use client";

import { useActionState } from "react";
import { Button, Field, Input } from "@/ui";
import { adjustPointsAction } from "../customer-actions";
import type { AdminFormState } from "../actions";

const INITIAL: AdminFormState = {};

/** Every adjustment needs a reason; the ledger is the only record of why. */
export function PointsAdjuster({ customerId, balance }: { customerId: string; balance: number }) {
  const [state, action, pending] = useActionState(adjustPointsAction, INITIAL);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="customerId" value={customerId} />
      <div className="grid gap-3 sm:grid-cols-[7rem_1fr]">
        <Field label="Points" required hint="Negative to deduct">
          {(props) => <Input {...props} name="points" type="number" step={1} required />}
        </Field>
        <Field label="Reason" required>
          {(props) => (
            <Input {...props} name="reason" placeholder="Goodwill after late delivery" required />
          )}
        </Field>
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-[var(--color-critical)]">
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p role="status" className="text-sm text-[var(--color-positive)]">
          Recorded
        </p>
      ) : null}
      <Button type="submit" size="sm" disabled={pending} className="w-fit">
        Adjust balance ({balance})
      </Button>
    </form>
  );
}
