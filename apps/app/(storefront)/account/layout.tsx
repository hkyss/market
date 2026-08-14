import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { currentViewer } from "@/modules/identity";
import { SignOutButton } from "@/modules/identity/ui";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";

/** Reads the session on every request; never prerendered. */
export const dynamic = "force-dynamic";

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const viewer = await currentViewer();
  if (!viewer) redirect("/sign-in");
  const copy = dictionary(LOCALE);

  const links = [
    { href: "/account", label: copy.account.overview },
    { href: "/account/orders", label: copy.account.orders },
    { href: "/account/loyalty", label: copy.account.loyalty },
    { href: "/account/addresses", label: copy.account.addresses }
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl tracking-tightest">{copy.account.title}</h1>
          <p className="mt-1 text-sm text-[var(--content-muted)]">{viewer.email}</p>
        </div>
        <SignOutButton label={copy.common.signOut} />
      </div>

      <div className="grid gap-10 lg:grid-cols-[12rem_1fr]">
        <nav aria-label={copy.account.title} className="flex flex-col gap-1">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md px-3 py-2 text-sm text-[var(--content-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--content)]"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div>{children}</div>
      </div>
    </div>
  );
}
