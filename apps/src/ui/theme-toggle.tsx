"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { isThemeChoice, THEME_COOKIE, type ThemeChoice } from "./theme";

const ORDER: readonly ThemeChoice[] = ["system", "light", "dark"];
const ONE_YEAR = 60 * 60 * 24 * 365;

const ICON = { system: Monitor, light: Sun, dark: Moon } as const;

/**
 * Three states, not two: a reader who has expressed no preference should follow
 * their system, and there is no way to say that with a switch.
 *
 * The choice is a cookie rather than local storage so the server can stamp the
 * attribute while rendering; picking it up on the client instead would show the
 * wrong palette for one frame on every load.
 */
export function ThemeToggle({ labels }: { labels: Record<ThemeChoice, string> }) {
  const [choice, setChoice] = useState<ThemeChoice>("system");

  useEffect(() => {
    const stamped = document.documentElement.dataset.theme;
    if (isThemeChoice(stamped)) setChoice(stamped);
  }, []);

  const advance = (): void => {
    const next = ORDER[(ORDER.indexOf(choice) + 1) % ORDER.length] ?? "system";
    setChoice(next);

    if (next === "system") {
      delete document.documentElement.dataset.theme;
      document.cookie = `${THEME_COOKIE}=; path=/; max-age=0; samesite=lax`;
    } else {
      document.documentElement.dataset.theme = next;
      document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
    }
  };

  const Icon = ICON[choice];

  return (
    <button
      type="button"
      onClick={advance}
      aria-label={labels[choice]}
      title={labels[choice]}
      className="flex size-9 items-center justify-center rounded-md text-[var(--content-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--content)]"
    >
      <Icon className="size-4" />
    </button>
  );
}
