import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { User } from "lucide-react";
import { navigationTree, rootCategories } from "@/modules/catalog";
import { CategoryDrawer, CategoryTree, SearchBox } from "@/modules/catalog/ui";
import { CartCountLink, CartLinkFallback } from "@/modules/cart/ui/server";
import { CartSync } from "@/modules/cart/ui";
import { listFooterPages } from "@/modules/content";
import { SavedCountLink, SavedProvider } from "@/modules/saved/ui";
import { RealtimeProvider } from "@/modules/realtime/ui";
import { ChatWidget } from "@/modules/support/ui";
import { ThemeToggle } from "@/ui";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";

export default async function StorefrontLayout({ children }: { children: ReactNode }) {
  const copy = dictionary(LOCALE);
  const [tree, roots, pages] = await Promise.all([
    navigationTree(LOCALE),
    rootCategories(LOCALE, 8),
    listFooterPages(LOCALE)
  ]);

  return (
    <RealtimeProvider>
      <CartSync />
      <ChatWidget
        labels={{
          open: copy.support.open,
          title: copy.support.title,
          online: copy.support.online,
          offline: copy.support.offline,
          placeholder: copy.support.placeholder,
          send: copy.support.send,
          close: copy.support.close,
          typing: copy.support.staffTyping,
          empty: copy.support.empty
        }}
      />
      <SavedProvider>
        <div className="flex min-h-dvh flex-col">
          <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--surface)]/85 backdrop-blur-md">
            <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
              <Link
                href="/"
                className="text-sm font-medium uppercase tracking-[0.2em] text-[var(--content)]"
              >
                {copy.common.brand}
              </Link>

              {/* Categories live in the left menu; the header only opens it. */}
              <CategoryDrawer label={copy.nav.categories}>
                <CategoryTree
                  nodes={tree}
                  labels={{ categories: copy.nav.categories, all: copy.nav.allProducts }}
                />
              </CategoryDrawer>

              <nav aria-label="Primary" className="hidden items-center gap-5 text-sm md:flex">
                <Link
                  href="/catalog"
                  className="text-[var(--content-muted)] hover:text-[var(--content)]"
                >
                  {copy.nav.catalog}
                </Link>
                <Link
                  href="/promotions"
                  className="text-[var(--content-muted)] hover:text-[var(--content)]"
                >
                  {copy.nav.promotions}
                </Link>
                <Link
                  href="/journal"
                  className="text-[var(--content-muted)] hover:text-[var(--content)]"
                >
                  {copy.nav.journal}
                </Link>
              </nav>

              <SearchBox
                locale={LOCALE}
                className="ml-auto hidden max-w-xs flex-1 md:block"
                labels={{
                  search: copy.common.search,
                  placeholder: copy.common.searchPlaceholder,
                  searching: copy.search.searching,
                  noResults: copy.search.noResults,
                  showAll: copy.search.showAll
                }}
              />

              <div className="ml-auto flex items-center gap-1 md:ml-0">
                <ThemeToggle
                  labels={{
                    system: copy.common.themeSystem,
                    light: copy.common.themeLight,
                    dark: copy.common.themeDark
                  }}
                />
                <SavedCountLink list="compare" href="/compare" label={copy.common.compare} />
                <SavedCountLink list="favorites" href="/favorites" label={copy.common.favorites} />
                <IconLink href="/account" label={copy.common.account}>
                  <User className="size-4" />
                </IconLink>
                <Suspense fallback={<CartLinkFallback label={copy.common.cart} />}>
                  <CartCountLink label={copy.common.cart} />
                </Suspense>
              </div>
            </div>
          </header>

          <main className="flex-1">{children}</main>

          <footer className="mt-24 border-t border-[var(--line)]">
            <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4 lg:px-8">
              <div>
                <p className="text-sm font-medium uppercase tracking-[0.2em]">
                  {copy.common.brand}
                </p>
                <p className="mt-3 max-w-xs text-sm text-[var(--content-muted)]">
                  {copy.common.tagline}
                </p>
              </div>
              <FooterColumn title={copy.nav.catalog}>
                {roots.map((node) => (
                  <FooterLink key={node.id} href={`/catalog/${node.slug}`}>
                    {node.name}
                  </FooterLink>
                ))}
              </FooterColumn>
              <FooterColumn title="Information">
                {pages.map((page) => (
                  <FooterLink key={page.slug} href={`/page/${page.slug}`}>
                    {page.title}
                  </FooterLink>
                ))}
              </FooterColumn>
              <FooterColumn title="Help">
                <FooterLink href="/faq">{copy.nav.faq}</FooterLink>
                <FooterLink href="/contact">{copy.nav.contact}</FooterLink>
                <FooterLink href="/journal">{copy.nav.journal}</FooterLink>
                <FooterLink href="/trade-in">{copy.tradeIn.title}</FooterLink>
              </FooterColumn>
            </div>
          </footer>
        </div>
      </SavedProvider>
    </RealtimeProvider>
  );
}

function IconLink({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className="flex size-9 items-center justify-center rounded-md text-[var(--content-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--content)]"
    >
      {children}
    </Link>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-3 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
        {title}
      </p>
      <ul className="space-y-2">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li>
      <Link href={href} className="text-sm text-[var(--content-muted)] hover:text-[var(--content)]">
        {children}
      </Link>
    </li>
  );
}
