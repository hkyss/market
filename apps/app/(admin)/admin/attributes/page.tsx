import type { Metadata } from "next";
import { adminAttributes } from "@/modules/admin";
import { AttributeRow, NewAttributeForm } from "@/modules/admin/ui";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";

export const metadata: Metadata = {
  title: dictionary(LOCALE).admin.attributes,
  robots: { index: false, follow: false }
};

export default async function AdminAttributesPage() {
  const copy = dictionary(LOCALE);
  const attributes = await adminAttributes(LOCALE);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl tracking-tightest">{copy.admin.attributes}</h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--content-muted)]">
          Characteristics are data, not schema: adding one here makes it filterable and comparable
          without a migration. A key and a type cannot change once products carry values under them.
        </p>
      </div>

      <NewAttributeForm />

      <div className="flex flex-col gap-4">
        {attributes.map((attribute) => (
          <AttributeRow key={attribute.id} attribute={attribute} />
        ))}
      </div>
    </div>
  );
}
