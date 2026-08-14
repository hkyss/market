import { adminFaq, deleteFaqEntryAction, faqGroupOptions } from "@/modules/admin";
import { DeleteContentButton, FaqEntryEditor, NewFaqEntryForm } from "@/modules/admin/ui";
import { EmptyState } from "@/ui";
import { DEFAULT_LOCALE as LOCALE } from "@/i18n";

export default async function AdminFaqPage() {
  const [entries, groups] = await Promise.all([adminFaq(LOCALE), faqGroupOptions(LOCALE)]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl tracking-tightest">FAQ</h1>
        <p className="mt-1 text-sm text-[var(--content-muted)]">
          Published entries appear on the storefront and in its structured data.
        </p>
      </div>

      {groups.length > 0 ? <NewFaqEntryForm groups={groups} /> : null}

      {entries.length === 0 ? (
        <EmptyState title="No questions yet" />
      ) : (
        <div className="flex flex-col gap-4">
          {entries.map((entry) => (
            <div key={entry.id} className="flex flex-col gap-2">
              <FaqEntryEditor entry={entry} />
              <div className="pl-1">
                <DeleteContentButton
                  action={deleteFaqEntryAction}
                  id={entry.id}
                  label="Delete entry"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
