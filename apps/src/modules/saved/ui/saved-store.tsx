"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from "react";
import { LIST_LIMITS, toggle, type SavedList } from "../domain/lists";
import { setSavedAction, syncSavedAction } from "../application/actions";

interface SavedState {
  ids: Readonly<Record<SavedList, readonly string[]>>;
  has(list: SavedList, productId: string): boolean;
  count(list: SavedList): number;
  toggle(list: SavedList, productId: string): void;
  limitHit?: SavedList;
}

const SavedContext = createContext<SavedState | undefined>(undefined);

const STORAGE_PREFIX = "resonant.saved.";
const EMPTY: Record<SavedList, readonly string[]> = { favorites: [], compare: [] };

function readLocal(list: SavedList): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + list);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function writeLocal(list: SavedList, ids: readonly string[]): void {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + list, JSON.stringify(ids));
  } catch {
    // A full or blocked storage must not break the page.
  }
}

/**
 * A guest's lists live in localStorage; once signed in the same lists are
 * mirrored to the account. The component tree above never has to know which.
 */
export function SavedProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<Record<SavedList, readonly string[]>>(EMPTY);
  const [signedIn, setSignedIn] = useState(false);
  const [limitHit, setLimitHit] = useState<SavedList>();

  useEffect(() => {
    let cancelled = false;
    const local = { favorites: readLocal("favorites"), compare: readLocal("compare") };
    setIds(local);

    void (async () => {
      const [favorites, compare] = await Promise.all([
        syncSavedAction("favorites", local.favorites),
        syncSavedAction("compare", local.compare)
      ]);
      if (cancelled) return;
      setSignedIn(favorites.signedIn);
      if (favorites.signedIn) {
        setIds({ favorites: favorites.ids, compare: compare.ids });
        writeLocal("favorites", []);
        writeLocal("compare", []);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!limitHit) return;
    const timer = setTimeout(() => setLimitHit(undefined), 2500);
    return () => clearTimeout(timer);
  }, [limitHit]);

  const toggleItem = useCallback(
    (list: SavedList, productId: string) => {
      setIds((current) => {
        const outcome = toggle(current[list], productId, list);
        if (outcome.rejected) {
          setLimitHit(list);
          return current;
        }
        const nextSaved = outcome.ids.includes(productId);
        if (signedIn) void setSavedAction(list, productId, nextSaved);
        else writeLocal(list, outcome.ids);
        return { ...current, [list]: outcome.ids };
      });
    },
    [signedIn]
  );

  const value = useMemo<SavedState>(
    () => ({
      ids,
      has: (list, productId) => ids[list].includes(productId),
      count: (list) => ids[list].length,
      toggle: toggleItem,
      ...(limitHit ? { limitHit } : {})
    }),
    [ids, limitHit, toggleItem]
  );

  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

export function useSaved(): SavedState {
  const context = useContext(SavedContext);
  if (!context) throw new Error("useSaved must be used inside SavedProvider");
  return context;
}

export { LIST_LIMITS };
