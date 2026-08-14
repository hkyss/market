import Link from "next/link";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";

export default function NotFound() {
  const copy = dictionary(LOCALE);
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col justify-center px-4 py-20 sm:px-6">
      <p className="text-2xs uppercase tracking-[0.2em] text-[var(--content-subtle)]">404</p>
      <h1 className="mt-3 text-3xl tracking-tightest">This page does not exist</h1>
      <p className="prose-measure mt-3 text-sm text-[var(--content-muted)]">
        The link may be old, or the product may have been withdrawn. The catalog is the fastest way
        back.
      </p>
      <div className="mt-8 flex flex-wrap gap-4 text-sm">
        <Link href="/catalog" className="underline underline-offset-4 hover:text-[var(--accent)]">
          {copy.home.browseCatalog}
        </Link>
        <Link href="/contact" className="underline underline-offset-4 hover:text-[var(--accent)]">
          {copy.nav.contact}
        </Link>
      </div>
    </div>
  );
}
