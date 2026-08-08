"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import { formatMoney } from "@/modules/shared/domain";
import { interpolate } from "@/i18n";
import { cn } from "@/ui";
import { MIN_QUERY_LENGTH } from "../domain/filter";
import type { ProductCard, SearchSuggestions } from "../domain/product";

export interface SearchBoxProps {
  locale: string;
  className?: string;
  labels: {
    search: string;
    placeholder: string;
    searching: string;
    noResults: string;
    /** Carries `{count}`. */
    showAll: string;
  };
}

/** Long enough that a fast typist issues one request, short enough to feel live. */
const DEBOUNCE_MS = 180;

const CATALOG_PATH = "/catalog";

function catalogHref(query: string): string {
  return `${CATALOG_PATH}?search=${encodeURIComponent(query)}`;
}

/**
 * A search field that answers while it is typed. The form still submits to the
 * catalog, so the header search works before hydration and without JavaScript;
 * the dropdown is the enhancement on top.
 */
export function SearchBox({ locale, className, labels }: SearchBoxProps) {
  const router = useRouter();
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestions>();
  const [pending, setPending] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const trimmed = query.trim();
  const eligible = trimmed.length >= MIN_QUERY_LENGTH;
  // Results for an earlier query stay on screen while the next one loads, so
  // the panel never flickers empty between keystrokes.
  const items = suggestions?.items ?? [];
  const remaining = (suggestions?.total ?? 0) - items.length;
  const expanded = open && eligible;

  const close = useCallback(() => {
    setOpen(false);
    setActive(-1);
  }, []);

  useEffect(() => {
    if (!eligible) {
      setSuggestions(undefined);
      setPending(false);
      return;
    }

    setPending(true);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch(`/api/search?search=${encodeURIComponent(trimmed)}`, {
            signal: controller.signal
          });
          if (!response.ok) throw new Error(`Search failed: ${response.status}`);
          setSuggestions((await response.json()) as SearchSuggestions);
        } catch {
          // An aborted keystroke is not a failure; anything else leaves the
          // shopper with the plain catalog search, which still works.
          if (!controller.signal.aborted) setSuggestions({ query: trimmed, items: [], total: 0 });
        } finally {
          if (!controller.signal.aborted) setPending(false);
        }
      })();
    }, DEBOUNCE_MS);

    // Aborting on every change is also what keeps a slow early response from
    // overwriting the answer to a later keystroke.
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [eligible, trimmed]);

  useEffect(() => {
    if (!expanded) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [close, expanded]);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const chosen = items[active];
    close();
    if (chosen) router.push(`/product/${chosen.slug}`);
    else if (eligible) router.push(catalogHref(trimmed));
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    if (!expanded || items.length === 0) return;

    event.preventDefault();
    setActive((current) => {
      const step = event.key === "ArrowDown" ? 1 : -1;
      // -1 is the input itself, so both ends of the list return focus to it.
      const next = current + step;
      if (next < -1) return items.length - 1;
      if (next >= items.length) return -1;
      return next;
    });
  };

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <form action={CATALOG_PATH} role="search" onSubmit={submit}>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--content-subtle)]" />
          <input
            type="search"
            name="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(-1);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-label={labels.search}
            aria-expanded={expanded}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            autoComplete="off"
            placeholder={labels.placeholder}
            className="h-9 w-full rounded-md border border-[var(--line)] bg-[var(--surface-raised)] pl-9 pr-3 text-sm placeholder:text-[var(--content-subtle)]"
          />
        </div>
      </form>

      {expanded ? (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--surface-raised)] shadow-lg">
          <ul id={listId} role="listbox" aria-label={labels.search}>
            {items.map((product, index) => (
              <li
                key={product.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                onPointerEnter={() => setActive(index)}
              >
                <SuggestionLink
                  product={product}
                  locale={locale}
                  active={index === active}
                  onSelect={close}
                />
              </li>
            ))}
          </ul>

          {items.length === 0 ? (
            <p role="status" className="px-3 py-4 text-center text-sm text-[var(--content-muted)]">
              {pending ? labels.searching : labels.noResults}
            </p>
          ) : null}

          {remaining > 0 ? (
            <Link
              href={catalogHref(trimmed)}
              onClick={close}
              className="block border-t border-[var(--line)] px-3 py-2.5 text-center text-2xs uppercase tracking-wide text-[var(--content-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--content)]"
            >
              {interpolate(labels.showAll, { count: suggestions?.total ?? 0 })}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function SuggestionLink({
  product,
  locale,
  active,
  onSelect
}: {
  product: ProductCard;
  locale: string;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <Link
      href={`/product/${product.slug}`}
      onClick={onSelect}
      tabIndex={-1}
      className={cn(
        "flex items-center gap-3 px-3 py-2",
        active ? "bg-[var(--surface-sunken)]" : undefined
      )}
    >
      <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[var(--surface-sunken)]">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.imageUrl} alt="" className="size-full object-cover" />
        ) : null}
      </span>
      <span className="min-w-0 flex-1">
        {product.brandName ? (
          <span className="block truncate text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
            {product.brandName}
          </span>
        ) : null}
        <span className="block truncate text-sm">{product.name}</span>
      </span>
      {product.price ? (
        <span className="shrink-0 text-sm tabular-nums text-[var(--content-muted)]">
          {formatMoney(product.price, locale)}
        </span>
      ) : null}
    </Link>
  );
}
