/**
 * Locale codes are data, not a closed union: an operator adds a language in the
 * admin and the storefront picks it up without a code change.
 */
export type LocaleCode = string;

export interface Locale {
  readonly code: LocaleCode;
  readonly name: string;
  readonly isDefault: boolean;
  readonly isActive: boolean;
  /** Postgres text-search configuration used for this locale's content. */
  readonly textSearchConfig: string;
}

export const FALLBACK_LOCALE: LocaleCode = "en";

export function pickTranslation<T extends { locale: LocaleCode }>(
  translations: readonly T[],
  wanted: LocaleCode,
  fallback: LocaleCode = FALLBACK_LOCALE
): T | undefined {
  return (
    translations.find((item) => item.locale === wanted) ??
    translations.find((item) => item.locale === fallback) ??
    translations[0]
  );
}

/** Default locale is served from the URL root; others are prefixed. */
export function localePathPrefix(locale: LocaleCode, defaultLocale: LocaleCode): string {
  return locale === defaultLocale ? "" : `/${locale}`;
}
