"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AppError } from "@/modules/shared";
import { requireStaff } from "@/modules/identity";
import {
  addAttributeOption,
  assignCategoryFilter,
  createAttribute,
  deleteAttribute,
  deleteAttributeOption,
  removeCategoryFilter,
  saveCategoryFilters,
  updateAttribute
} from "./attribute-editing";
import type { AdminFormState } from "./actions";
import { DEFAULT_LOCALE as LOCALE } from "@/i18n";

const KEY = z
  .string()
  .min(2)
  .max(60)
  .regex(/^[a-z][a-z0-9_]*$/, "Use lowercase letters, digits and underscores");

const WIDGET = z.enum(["checkbox", "range", "toggle", "select", "color"]);
const TYPE = z.enum(["text", "number", "boolean", "option"]);

function optional(value: FormDataEntryValue | null): string | undefined {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : undefined;
}

function toState(error: unknown): AdminFormState {
  if (error instanceof AppError) return { error: error.message };
  if (error instanceof z.ZodError) {
    return { error: error.issues[0]?.message ?? "Invalid input" };
  }
  return { error: "Could not save — the key may already be in use." };
}

export async function createAttributeAction(
  _state: AdminFormState,
  formData: FormData
): Promise<AdminFormState> {
  await requireStaff();
  try {
    const input = {
      key: KEY.parse(String(formData.get("key") ?? "").trim()),
      type: TYPE.parse(formData.get("type")),
      label: z
        .string()
        .min(2)
        .max(120)
        .parse(String(formData.get("label") ?? "").trim()),
      defaultWidget: WIDGET.parse(formData.get("defaultWidget")),
      isFilterable: formData.get("isFilterable") === "on",
      isComparable: formData.get("isComparable") === "on",
      showInSpecs: formData.get("showInSpecs") === "on",
      sortOrder: z.coerce
        .number()
        .int()
        .min(0)
        .max(999)
        .parse(formData.get("sortOrder") ?? 0),
      ...(optional(formData.get("unit")) ? { unit: optional(formData.get("unit")) } : {})
    };
    await createAttribute(LOCALE, input);
  } catch (error) {
    return toState(error);
  }
  revalidatePath("/admin/attributes");
  return { ok: true };
}

export async function updateAttributeAction(
  _state: AdminFormState,
  formData: FormData
): Promise<AdminFormState> {
  await requireStaff();
  try {
    const id = z.string().uuid().parse(formData.get("id"));
    await updateAttribute(id, LOCALE, {
      label: z
        .string()
        .min(2)
        .max(120)
        .parse(String(formData.get("label") ?? "").trim()),
      defaultWidget: WIDGET.parse(formData.get("defaultWidget")),
      isFilterable: formData.get("isFilterable") === "on",
      isComparable: formData.get("isComparable") === "on",
      showInSpecs: formData.get("showInSpecs") === "on",
      sortOrder: z.coerce
        .number()
        .int()
        .min(0)
        .max(999)
        .parse(formData.get("sortOrder") ?? 0),
      ...(optional(formData.get("unit")) ? { unit: optional(formData.get("unit")) } : {})
    });
  } catch (error) {
    return toState(error);
  }
  revalidatePath("/admin/attributes");
  return { ok: true };
}

export async function deleteAttributeAction(
  _state: AdminFormState,
  formData: FormData
): Promise<AdminFormState> {
  await requireStaff();
  try {
    await deleteAttribute(z.string().uuid().parse(formData.get("id")));
  } catch (error) {
    return toState(error);
  }
  revalidatePath("/admin/attributes");
  return { ok: true };
}

export async function addOptionAction(
  _state: AdminFormState,
  formData: FormData
): Promise<AdminFormState> {
  await requireStaff();
  try {
    const attributeId = z.string().uuid().parse(formData.get("attributeId"));
    const value = KEY.parse(String(formData.get("value") ?? "").trim());
    await addAttributeOption(attributeId, LOCALE, {
      value,
      label: z
        .string()
        .min(1)
        .max(120)
        .parse(String(formData.get("label") ?? "").trim()),
      sortOrder: z.coerce
        .number()
        .int()
        .min(0)
        .max(999)
        .parse(formData.get("sortOrder") ?? 0),
      ...(optional(formData.get("hexColor"))
        ? { hexColor: optional(formData.get("hexColor")) }
        : {})
    });
  } catch (error) {
    return toState(error);
  }
  revalidatePath("/admin/attributes");
  return { ok: true };
}

export async function deleteOptionAction(
  _state: AdminFormState,
  formData: FormData
): Promise<AdminFormState> {
  await requireStaff();
  try {
    await deleteAttributeOption(z.string().uuid().parse(formData.get("optionId")));
  } catch (error) {
    return toState(error);
  }
  revalidatePath("/admin/attributes");
  return { ok: true };
}

export async function assignCategoryFilterAction(formData: FormData): Promise<void> {
  await requireStaff();
  const categoryId = z.string().uuid().parse(formData.get("categoryId"));
  const attributeId = z.string().uuid().parse(formData.get("attributeId"));
  await assignCategoryFilter(categoryId, attributeId);
  revalidatePath(`/admin/categories/${categoryId}`);
}

export async function removeCategoryFilterAction(formData: FormData): Promise<void> {
  await requireStaff();
  const categoryId = z.string().uuid().parse(formData.get("categoryId"));
  await removeCategoryFilter(z.string().uuid().parse(formData.get("filterId")));
  revalidatePath(`/admin/categories/${categoryId}`);
}

export async function saveCategoryFiltersAction(
  _state: AdminFormState,
  formData: FormData
): Promise<AdminFormState> {
  await requireStaff();
  try {
    const categoryId = z.string().uuid().parse(formData.get("categoryId"));
    const ids = formData.getAll("filterId").map(String);
    await saveCategoryFilters(
      categoryId,
      ids.map((id) => ({
        id,
        widget: WIDGET.parse(formData.get(`widget_${id}`)),
        sortOrder: z.coerce
          .number()
          .int()
          .min(0)
          .max(999)
          .parse(formData.get(`order_${id}`) ?? 0),
        collapsed: formData.get(`collapsed_${id}`) === "on"
      }))
    );
    revalidatePath(`/admin/categories/${categoryId}`);
  } catch (error) {
    return toState(error);
  }
  return { ok: true };
}
