"use client";

import { useEffect, useState } from "react";
import { recentlyViewedAction } from "../application/saved-queries";
import { record, RECENTLY_VIEWED_KEY, RECENTLY_VIEWED_LIMIT } from "../domain/recently-viewed";
import type { ProductCard as ProductCardModel } from "../domain/product";
import { ProductCard } from "./product-card";

export interface RecentlyViewedProps {
  /** Recorded on mount and left out of the row; omit on a page with no product. */
  currentProductId?: string;
  heading: string;
  locale: string;
  labels: { inStock: string; outOfStock: string; favorite: string; compare: string };
}

function readTrail(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENTLY_VIEWED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/**
 * The trail is written without being asked for, so it never leaves the browser:
 * only the ids travel, and only to turn them into cards.
 */
export function RecentlyViewed({ currentProductId, heading, locale, labels }: RecentlyViewedProps) {
  const [cards, setCards] = useState<readonly ProductCardModel[]>([]);

  useEffect(() => {
    const previous = readTrail();

    if (currentProductId) {
      try {
        window.localStorage.setItem(
          RECENTLY_VIEWED_KEY,
          JSON.stringify(record(previous, currentProductId))
        );
      } catch {
        // A browser refusing storage is not a reason to fail the page.
      }
    }

    const toShow = previous.filter((id) => id !== currentProductId).slice(0, RECENTLY_VIEWED_LIMIT);
    if (toShow.length === 0) return;

    let live = true;
    void recentlyViewedAction(toShow).then((found) => {
      if (live) setCards(found);
    });
    return () => {
      live = false;
    };
  }, [currentProductId]);

  if (cards.length === 0) return null;

  return (
    <section className="mt-20">
      <h2 className="mb-6 text-lg tracking-tightest">{heading}</h2>
      <ul className="grid grid-cols-2 gap-6 md:grid-cols-4">
        {cards.slice(0, 4).map((card) => (
          <li key={card.id}>
            <ProductCard product={card} locale={locale} labels={labels} />
          </li>
        ))}
      </ul>
    </section>
  );
}
