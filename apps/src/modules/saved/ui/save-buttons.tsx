"use client";

import Link from "next/link";
import { Heart, Scale } from "lucide-react";
import { cn } from "@/ui";
import { useSaved } from "./saved-store";
import type { SavedList } from "../domain/lists";

export interface SaveToggleProps {
  productId: string;
  list: SavedList;
  labels: { add: string; remove: string; limit: string };
  variant?: "icon" | "inline";
}

const ICONS = { favorites: Heart, compare: Scale } as const;

export function SaveToggle({ productId, list, labels, variant = "icon" }: SaveToggleProps) {
  const saved = useSaved();
  const active = saved.has(list, productId);
  const Icon = ICONS[list];
  const label = active ? labels.remove : labels.add;

  if (variant === "inline") {
    return (
      <button
        type="button"
        onClick={() => saved.toggle(list, productId)}
        aria-pressed={active}
        className={cn(
          "flex items-center gap-2 text-sm transition-colors",
          active
            ? "text-[var(--accent)]"
            : "text-[var(--content-muted)] hover:text-[var(--content)]"
        )}
      >
        <Icon className={cn("size-4", active && "fill-current")} />
        {label}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => saved.toggle(list, productId)}
      aria-pressed={active}
      aria-label={label}
      title={saved.limitHit === list ? labels.limit : label}
      className={cn(
        "flex size-8 items-center justify-center rounded-md backdrop-blur-sm transition-colors",
        active
          ? "bg-[var(--surface-raised)]/90 text-[var(--accent)]"
          : "bg-[var(--surface-raised)]/70 text-[var(--content-muted)] hover:text-[var(--content)]"
      )}
    >
      <Icon className={cn("size-4", active && "fill-current")} />
    </button>
  );
}

export interface SavedCountLinkProps {
  list: SavedList;
  href: string;
  label: string;
}

/** Header badge; renders nothing until hydration so SSR and client agree. */
export function SavedCountLink({ list, href, label }: SavedCountLinkProps) {
  const saved = useSaved();
  const count = saved.count(list);
  const Icon = ICONS[list];

  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className="relative flex size-9 items-center justify-center rounded-md text-[var(--content-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--content)]"
    >
      <Icon className="size-4" />
      {count > 0 ? (
        <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[0.5625rem] font-medium tabular-nums text-[var(--accent-content)]">
          {count}
        </span>
      ) : null}
    </Link>
  );
}
