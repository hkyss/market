import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/ui";
import type { CategoryNode } from "../infrastructure/taxonomy-repository";

export interface CategoryTreeProps {
  nodes: readonly CategoryNode[];
  /** Open category, when the caller is a route that knows one. */
  activeSlug?: string;
  /** Set by the unfiltered catalog route; a menu rendered off-route sets neither. */
  rootIsActive?: boolean;
  labels: { categories: string; all: string };
  className?: string;
}

/**
 * A branch opens by being navigated into, not by a click handler: the server
 * already loads exactly the branch the current URL names. That keeps the menu
 * the same weight under fifty categories and under fifty thousand, needs no
 * JavaScript, and leaves every level linkable and crawlable.
 */
export function CategoryTree({
  nodes,
  activeSlug,
  rootIsActive = false,
  labels,
  className
}: CategoryTreeProps) {
  const open = openIds(nodes, activeSlug);

  return (
    <nav aria-label={labels.categories} className={cn("flex flex-col gap-3", className)}>
      <h2 className="text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
        {labels.categories}
      </h2>
      <ul className="flex flex-col gap-px">
        <li>
          <Link
            href="/catalog"
            aria-current={rootIsActive ? "page" : undefined}
            className={rowClass(rootIsActive, false)}
          >
            <span className="truncate">{labels.all}</span>
          </Link>
        </li>
        {nodes.map((node) => (
          <Branch key={node.id} node={node} activeSlug={activeSlug} open={open} />
        ))}
      </ul>
    </nav>
  );
}

function Branch({
  node,
  activeSlug,
  open
}: {
  node: CategoryNode;
  activeSlug: string | undefined;
  open: ReadonlySet<string>;
}) {
  const isActive = node.slug === activeSlug;
  const isOpen = open.has(node.id);

  return (
    <li>
      <Link
        href={`/catalog/${node.slug}`}
        aria-current={isActive ? "page" : undefined}
        aria-expanded={node.childCount > 0 ? isOpen : undefined}
        className={rowClass(isActive, isOpen)}
      >
        <span className="truncate">{node.name}</span>
        {node.childCount > 0 ? (
          <ChevronRight
            aria-hidden
            className={cn(
              "ml-auto size-3.5 shrink-0 text-[var(--content-subtle)] transition-transform duration-200 ease-[var(--ease-out-quint)]",
              isOpen && "rotate-90"
            )}
          />
        ) : null}
      </Link>

      {node.children.length > 0 ? (
        <ul className="ml-2.5 mt-px flex flex-col gap-px border-l border-[var(--line)] pl-1.5">
          {node.children.map((child) => (
            <Branch key={child.id} node={child} activeSlug={activeSlug} open={open} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function rowClass(isActive: boolean, isOpen: boolean): string {
  return cn(
    "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors duration-150 ease-[var(--ease-out-quint)]",
    "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)]",
    isActive
      ? "bg-[var(--surface-sunken)] font-medium text-[var(--content)]"
      : isOpen
        ? "text-[var(--content)] hover:bg-[var(--surface-sunken)]"
        : "text-[var(--content-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--content)]"
  );
}

/** The active node and every ancestor above it — the branch drawn open. */
function openIds(nodes: readonly CategoryNode[], activeSlug: string | undefined): Set<string> {
  const ids = new Set<string>();
  const walk = (branch: readonly CategoryNode[]): boolean =>
    branch.some((node) => {
      const hit = node.slug === activeSlug || walk(node.children);
      if (hit) ids.add(node.id);
      return hit;
    });
  if (activeSlug) walk(nodes);
  return ids;
}
