import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

const card = cva("rounded-lg", {
  variants: {
    tone: {
      raised: "bg-[var(--surface-raised)] border border-[var(--line)]",
      sunken: "bg-[var(--surface-sunken)]",
      plain: "bg-transparent"
    },
    padding: { none: "", sm: "p-3", md: "p-5", lg: "p-8" }
  },
  defaultVariants: { tone: "raised", padding: "md" }
});

export interface CardProps extends HTMLAttributes<HTMLDivElement>, VariantProps<typeof card> {}

export function Card({ className, tone, padding, ...props }: CardProps) {
  return <div className={cn(card({ tone, padding }), className)} {...props} />;
}

const badge = cva(
  "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-2xs font-medium uppercase tracking-wide",
  {
    variants: {
      tone: {
        neutral: "bg-[var(--surface-sunken)] text-[var(--content-muted)]",
        accent: "bg-[var(--color-brass-100)] text-[var(--color-brass-800)]",
        positive: "bg-[var(--color-positive)]/15 text-[var(--color-positive)]",
        caution: "bg-[var(--color-caution)]/20 text-[var(--color-caution)]",
        critical: "bg-[var(--color-critical)]/15 text-[var(--color-critical)]"
      }
    },
    defaultVariants: { tone: "neutral" }
  }
);

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badge> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badge({ tone }), className)} {...props} />;
}

export function Separator({ className, ...props }: HTMLAttributes<HTMLHRElement>) {
  return <hr className={cn("border-0 border-t border-[var(--line)]", className)} {...props} />;
}

export function EmptyState({
  title,
  description,
  action
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-[var(--line-strong)] px-6 py-16 text-center">
      <p className="text-sm font-medium text-[var(--content)]">{title}</p>
      {description ? (
        <p className="max-w-sm text-sm text-[var(--content-muted)]">{description}</p>
      ) : null}
      {action}
    </div>
  );
}

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-[var(--surface-sunken)]", className)}
      {...props}
    />
  );
}
