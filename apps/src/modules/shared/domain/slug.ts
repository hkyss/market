const SEPARATORS = /[\s_/\\.]+/g;
const DISALLOWED = /[^a-z0-9-]/g;
const REPEATED_DASHES = /-{2,}/g;
const EDGE_DASHES = /^-+|-+$/g;

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(SEPARATORS, "-")
    .replace(DISALLOWED, "")
    .replace(REPEATED_DASHES, "-")
    .replace(EDGE_DASHES, "");
}

export function isValidSlug(value: string): boolean {
  return value.length > 0 && value === slugify(value);
}

/** Appends a numeric suffix until the slug no longer collides. */
export function uniqueSlug(base: string, taken: ReadonlySet<string>): string {
  const root = slugify(base);
  if (!taken.has(root)) return root;
  let suffix = 2;
  while (taken.has(`${root}-${suffix}`)) suffix += 1;
  return `${root}-${suffix}`;
}
