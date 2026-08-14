import { searchSuggestions } from "@/modules/catalog";
import { DEFAULT_LOCALE as LOCALE } from "@/i18n";

/**
 * The typeahead reads through a GET so a keystroke that is already obsolete can
 * be aborted, which a server action cannot be. Suggestions follow the live
 * catalog, so they are never cached.
 */
export async function GET(request: Request): Promise<Response> {
  const query = new URL(request.url).searchParams.get("search") ?? "";
  const suggestions = await searchSuggestions(query, LOCALE);

  return Response.json(suggestions, { headers: { "cache-control": "no-store" } });
}
