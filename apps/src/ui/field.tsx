"use client";

import * as LabelPrimitive from "@radix-ui/react-label";
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { useId } from "react";
import { cn } from "./cn";

const controlBase =
  "w-full rounded-md border border-[var(--line-strong)] bg-[var(--surface-raised)] px-3 text-sm text-[var(--content)] placeholder:text-[var(--content-subtle)] transition-colors disabled:opacity-45 aria-[invalid=true]:border-[var(--color-critical)]";

export function Label({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      className={cn("text-xs font-medium tracking-wide text-[var(--content-muted)]", className)}
      {...props}
    />
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(controlBase, "h-10", className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea className={cn(controlBase, "min-h-24 py-2 leading-relaxed", className)} {...props} />
  );
}

export interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: (props: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby": string;
  }) => ReactNode;
}

/** Wires label, hint, and error to one control so every form is accessible by default. */
export function Field({ label, hint, error, required, children }: FieldProps) {
  const id = useId();
  const describedBy = `${id}-describe`;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="flex items-baseline gap-0.5">
        <Label htmlFor={id}>{label}</Label>
        {/* Outside the label so it never enters the control's accessible name;
            `required` on the input is what assistive technology announces. */}
        {required ? (
          <span aria-hidden className="text-[var(--color-critical)]">
            *
          </span>
        ) : null}
      </span>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": describedBy })}
      <p
        id={describedBy}
        className={cn(
          "text-2xs",
          error ? "text-[var(--color-critical)]" : "text-[var(--content-subtle)]"
        )}
      >
        {error ?? hint ?? ""}
      </p>
    </div>
  );
}
