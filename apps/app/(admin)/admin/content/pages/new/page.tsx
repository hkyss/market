import Link from "next/link";
import { PageEditor } from "@/modules/admin/ui";

export default function NewInformationPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href="/admin/content/pages"
          className="text-2xs text-[var(--content-muted)] hover:text-[var(--content)]"
        >
          ← Information pages
        </Link>
        <h1 className="mt-1 text-2xl tracking-tightest">New page</h1>
      </div>
      <PageEditor />
    </div>
  );
}
