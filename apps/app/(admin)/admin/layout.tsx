import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import {
  Boxes,
  ClipboardList,
  FileText,
  FolderTree,
  HelpCircle,
  LayoutDashboard,
  MessageSquare,
  MessagesSquare,
  Newspaper,
  Percent,
  SlidersHorizontal,
  Star,
  Truck,
  Users
} from "lucide-react";
import { currentViewer, isStaff } from "@/modules/identity";
import { SignOutButton } from "@/modules/identity/ui";
import { ActivityToasts } from "@/modules/admin/ui";
import { RealtimeProvider } from "@/modules/realtime/ui";
import { ToastProvider } from "@/ui";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";

/** Reads the session on every request; never prerendered. */
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const viewer = await currentViewer();
  if (!viewer) redirect("/sign-in");
  if (!isStaff(viewer)) redirect("/");

  const copy = dictionary(LOCALE);
  const groups = [
    {
      title: copy.admin.catalog,
      links: [
        { href: "/admin", label: copy.admin.dashboard, icon: LayoutDashboard },
        { href: "/admin/products", label: copy.admin.products, icon: Boxes },
        { href: "/admin/categories", label: copy.admin.categories, icon: FolderTree },
        { href: "/admin/attributes", label: copy.admin.attributes, icon: SlidersHorizontal }
      ]
    },
    {
      title: copy.admin.orders,
      links: [
        { href: "/admin/orders", label: copy.admin.orders, icon: ClipboardList },
        { href: "/admin/shipping", label: copy.admin.shipping, icon: Truck },
        { href: "/admin/promo-codes", label: "Promo codes", icon: Percent }
      ]
    },
    {
      title: copy.admin.content,
      links: [
        { href: "/admin/content/articles", label: "Journal", icon: Newspaper },
        { href: "/admin/content/pages", label: "Pages", icon: FileText },
        { href: "/admin/content/faq", label: "FAQ", icon: HelpCircle }
      ]
    },
    {
      title: "People",
      links: [
        { href: "/admin/customers", label: copy.admin.customers, icon: Users },
        { href: "/admin/conversations", label: copy.admin.conversations, icon: MessagesSquare },
        { href: "/admin/reviews", label: copy.admin.reviews, icon: Star },
        { href: "/admin/submissions", label: copy.admin.submissions, icon: MessageSquare }
      ]
    }
  ];

  return (
    <RealtimeProvider>
      <ToastProvider>
        <ActivityToasts
          locale={LOCALE}
          labels={{
            newOrder: copy.admin.newOrder,
            newEnquiry: copy.admin.newEnquiry,
            newReview: copy.admin.newReview,
            newMessage: copy.admin.newMessage,
            outOfStock: copy.catalog.outOfStock
          }}
        />
        <div className="flex min-h-dvh">
          <aside className="hidden w-56 shrink-0 flex-col border-r border-[var(--line)] bg-[var(--surface-raised)] lg:flex">
            <div className="border-b border-[var(--line)] px-5 py-4">
              <Link href="/admin" className="text-sm font-medium uppercase tracking-[0.2em]">
                {copy.common.brand}
              </Link>
              <p className="mt-0.5 text-2xs text-[var(--content-subtle)]">Back office</p>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4">
              {groups.map((group) => (
                <div key={group.title} className="mb-5">
                  <p className="mb-1.5 px-2 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
                    {group.title}
                  </p>
                  {group.links.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-[var(--content-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--content)]"
                    >
                      <link.icon className="size-4" />
                      {link.label}
                    </Link>
                  ))}
                </div>
              ))}
            </nav>

            <div className="border-t border-[var(--line)] px-4 py-3">
              <p className="mb-2 truncate text-2xs text-[var(--content-subtle)]">{viewer.email}</p>
              <SignOutButton label={copy.common.signOut} />
            </div>
          </aside>

          <main className="min-w-0 flex-1 px-5 py-8 lg:px-10">{children}</main>
        </div>
      </ToastProvider>
    </RealtimeProvider>
  );
}
