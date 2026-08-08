export type SavedList = "favorites" | "compare";

export const SAVED_LISTS: readonly SavedList[] = ["favorites", "compare"];

/** Comparison is only useful while every column still fits on screen. */
export const LIST_LIMITS: Record<SavedList, number> = {
  favorites: 200,
  compare: 4
};

export function isSavedList(value: string): value is SavedList {
  return SAVED_LISTS.includes(value as SavedList);
}

export interface ToggleOutcome {
  readonly ids: readonly string[];
  readonly rejected: "limit" | undefined;
}

/** Pure toggle so the client store and the server repository agree on the rules. */
export function toggle(ids: readonly string[], productId: string, list: SavedList): ToggleOutcome {
  if (ids.includes(productId)) {
    return { ids: ids.filter((id) => id !== productId), rejected: undefined };
  }
  if (ids.length >= LIST_LIMITS[list]) {
    return { ids, rejected: "limit" };
  }
  return { ids: [...ids, productId], rejected: undefined };
}
