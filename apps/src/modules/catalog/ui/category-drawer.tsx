"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { Dialog, DialogTrigger, SheetContent } from "@/ui";

export interface CategoryDrawerProps {
  label: string;
  /** The category tree, rendered on the server and handed down as markup. */
  children: ReactNode;
}

/**
 * The same tree the catalog shows in its sidebar, reachable from any page. The
 * tree stays a server component, so this wrapper only owns the open state.
 */
export function CategoryDrawer({ label, children }: CategoryDrawerProps) {
  const [open, setOpen] = useState(false);

  // The tree is opaque server markup, so closing on navigation is delegated
  // from the container rather than wired into each link.
  const closeOnLink = (event: MouseEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("a")) setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        aria-label={label}
        className="flex size-9 items-center justify-center rounded-md text-[var(--content-muted)] transition-colors duration-150 hover:bg-[var(--surface-sunken)] hover:text-[var(--content)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)]"
      >
        <Menu className="size-4" />
      </DialogTrigger>
      <SheetContent side="left" title={label}>
        <div className="px-3 py-4" onClick={closeOnLink}>
          {children}
        </div>
      </SheetContent>
    </Dialog>
  );
}
