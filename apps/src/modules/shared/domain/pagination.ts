export interface PageRequest {
  readonly page: number;
  readonly perPage: number;
}

export interface Page<T> {
  readonly items: readonly T[];
  readonly total: number;
  readonly page: number;
  readonly perPage: number;
  readonly pageCount: number;
}

export const DEFAULT_PER_PAGE = 24;
const MAX_PER_PAGE = 96;

/**
 * OFFSET makes the database walk every row it skips, so an unbounded page
 * number is a cheap way to make it read the whole catalog. Nobody browses this
 * deep; anything deeper is a search or a filter.
 */
export const MAX_PAGE = 200;

export function pageRequest(page?: number, perPage?: number): PageRequest {
  return {
    page: Math.min(MAX_PAGE, Math.max(1, Math.trunc(page ?? 1))),
    perPage: Math.min(MAX_PER_PAGE, Math.max(1, Math.trunc(perPage ?? DEFAULT_PER_PAGE)))
  };
}

export function offsetOf(request: PageRequest): number {
  return (request.page - 1) * request.perPage;
}

export function page<T>(items: readonly T[], total: number, request: PageRequest): Page<T> {
  return {
    items,
    total,
    page: request.page,
    perPage: request.perPage,
    // Clamped alongside the request, so the pager never offers a page that
    // `pageRequest` would refuse to serve.
    pageCount: Math.min(MAX_PAGE, Math.max(1, Math.ceil(total / request.perPage)))
  };
}
