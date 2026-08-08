import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { currentCartCount } from "../application/cart-session";

export interface CartLinkProps {
  label: string;
}

/** Server component: the count is session state, so it is read per request. */
export async function CartCountLink({ label }: CartLinkProps) {
  return <CartLink label={label} count={await currentCartCount()} />;
}

/** Suspense fallback: the same target, without waiting on the count. */
export function CartLinkFallback({ label }: CartLinkProps) {
  return <CartLink label={label} count={0} />;
}

function CartLink({ label, count }: CartLinkProps & { count: number }) {
  return (
    <Link
      href="/cart"
      aria-label={count > 0 ? `${label} (${count})` : label}
      title={label}
      className="relative flex size-9 items-center justify-center rounded-md text-[var(--content-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--content)]"
    >
      <ShoppingBag className="size-4" />
      {count > 0 ? (
        <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[0.5625rem] font-medium tabular-nums text-[var(--accent-content)]">
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Link>
  );
}
