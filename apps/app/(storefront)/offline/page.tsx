import type { Metadata } from "next";
import Link from "next/link";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";

export const metadata: Metadata = {
  title: "Offline",
  robots: { index: false, follow: false }
};

/**
 * Served by the service worker when a navigation cannot reach the network.
 * Deliberately static: it must render from cache with nothing behind it.
 */
export default function OfflinePage() {
  const copy = dictionary(LOCALE);

  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center sm:px-6">
      <h1 className="text-2xl tracking-tightest">{copy.offline.title}</h1>
      <p className="prose-measure mt-3 text-sm text-[var(--content-muted)]">{copy.offline.body}</p>
      <Link
        href="/"
        className="mt-6 inline-block text-sm underline underline-offset-4 hover:text-[var(--accent)]"
      >
        {copy.offline.retry}
      </Link>
    </div>
  );
}
