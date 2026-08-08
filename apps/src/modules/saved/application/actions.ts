"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentCustomer } from "@/modules/identity";
import { isSavedList, type SavedList } from "../domain/lists";
import {
  addSaved,
  clearSaved,
  mergeSaved,
  removeSaved,
  savedIds
} from "../infrastructure/saved-repository";

const listSchema = z.string().refine(isSavedList, "Unknown list");
const idSchema = z.string().uuid();

export interface SavedSyncResult {
  readonly signedIn: boolean;
  readonly ids: readonly string[];
}

/**
 * Called once from the client after hydration. For a guest it is a no-op, so a
 * signed-out shopper never touches the database by clicking a heart.
 */
export async function syncSavedAction(
  list: string,
  localIds: readonly string[]
): Promise<SavedSyncResult> {
  const parsedList = listSchema.safeParse(list);
  if (!parsedList.success) return { signedIn: false, ids: [] };

  const customer = await currentCustomer();
  if (!customer) return { signedIn: false, ids: localIds };

  const valid = localIds.filter((id) => idSchema.safeParse(id).success);
  if (valid.length > 0) {
    await mergeSaved(customer.id, parsedList.data as SavedList, valid);
  }
  return { signedIn: true, ids: await savedIds(customer.id, parsedList.data as SavedList) };
}

export async function setSavedAction(
  list: string,
  productId: string,
  saved: boolean
): Promise<void> {
  const parsedList = listSchema.parse(list);
  const parsedId = idSchema.parse(productId);
  const customer = await currentCustomer();
  if (!customer) return;

  if (saved) await addSaved(customer.id, parsedList as SavedList, parsedId);
  else await removeSaved(customer.id, parsedList as SavedList, parsedId);

  revalidatePath("/favorites");
  revalidatePath("/compare");
}

export async function clearSavedAction(formData: FormData): Promise<void> {
  const list = listSchema.parse(formData.get("list"));
  const customer = await currentCustomer();
  if (customer) await clearSaved(customer.id, list as SavedList);
  revalidatePath("/favorites");
  revalidatePath("/compare");
}
