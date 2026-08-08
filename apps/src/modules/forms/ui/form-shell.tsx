"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/ui";
import { submitFormAction, type FormResult } from "../application/actions";
import { HONEYPOT_FIELD } from "../domain/honeypot";
import type { FormType } from "..";

export interface FormShellProps {
  type: FormType;
  submitLabel: string;
  sentLabel: string;
  failedLabel: string;
  hidden?: Readonly<Record<string, string>>;
  children: (error: (field: string) => string | undefined) => ReactNode;
}

/**
 * Submission, validation feedback, the honeypot and the success state are
 * written once here; each form only declares its own fields.
 */
export function FormShell({
  type,
  submitLabel,
  sentLabel,
  failedLabel,
  hidden,
  children
}: FormShellProps) {
  const [result, setResult] = useState<FormResult>();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    const outcome = await submitFormAction(type, new FormData(form));
    setPending(false);
    setResult(outcome);
    if (outcome.ok) form.reset();
  }

  if (result?.ok) {
    return (
      <p role="status" className="text-sm text-[var(--color-positive)]">
        {sentLabel}
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      {Object.entries(hidden ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <input
        type="text"
        name={HONEYPOT_FIELD}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        className="absolute left-[-9999px] size-px"
      />
      {children((field) => result?.fieldErrors?.[field])}
      {result && !result.ok ? (
        <p role="alert" className="text-sm text-[var(--color-critical)]">
          {result.message ?? failedLabel}
        </p>
      ) : null}
      <Button type="submit" disabled={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}
