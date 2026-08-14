/**
 * Deliberately not a client module: the root layout reads the cookie while
 * rendering on the server, and a `"use client"` file cannot be called from
 * there — only rendered.
 */
export type ThemeChoice = "system" | "light" | "dark";

export const THEME_COOKIE = "theme";

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return value === "system" || value === "light" || value === "dark";
}
