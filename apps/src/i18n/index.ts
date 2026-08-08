import { en, type Dictionary } from "./dictionaries/en";

export type { Dictionary };

const DICTIONARIES: Record<string, Dictionary> = { en };

export const DEFAULT_LOCALE = "en";

export function dictionary(locale: string): Dictionary {
  return DICTIONARIES[locale] ?? en;
}

export function hasDictionary(locale: string): boolean {
  return locale in DICTIONARIES;
}

/** Fills `{name}` placeholders; missing values are left visible, not silently blank. */
export function interpolate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match
  );
}

export function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(value);
}

export function formatDate(value: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(value);
}

/**
 * Picks a plural form with Intl.PluralRules, so a language with more than two
 * forms only needs more keys in its dictionary, not different code.
 */
export function plural(
  forms: Readonly<Partial<Record<Intl.LDMLPluralRule, string>>>,
  count: number,
  locale: string
): string {
  const rule = new Intl.PluralRules(locale).select(count);
  const template = forms[rule] ?? forms.other ?? "";
  return interpolate(template, { count: formatNumber(count, locale) });
}
