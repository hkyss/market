"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AppError } from "@/modules/shared";
import { requireStaff } from "@/modules/identity";
import { adjustPoints, saveCustomerNote } from "./customer-detail";
import type { AdminFormState } from "./actions";

export async function adjustPointsAction(
  _state: AdminFormState,
  formData: FormData
): Promise<AdminFormState> {
  const viewer = await requireStaff();
  try {
    const customerId = z.string().uuid().parse(formData.get("customerId"));
    const points = z.coerce.number().int().min(-100_000).max(100_000).parse(formData.get("points"));
    const reason = z
      .string()
      .min(3)
      .max(200)
      .parse(String(formData.get("reason") ?? "").trim());
    await adjustPoints(customerId, points, reason, viewer.email);
    revalidatePath(`/admin/customers/${customerId}`);
  } catch (error) {
    if (error instanceof AppError) return { error: error.message };
    if (error instanceof z.ZodError) {
      return { error: error.issues[0]?.message ?? "Invalid adjustment" };
    }
    throw error;
  }
  return { ok: true };
}

export async function saveCustomerNoteAction(formData: FormData): Promise<void> {
  await requireStaff();
  const customerId = z.string().uuid().parse(formData.get("customerId"));
  await saveCustomerNote(customerId, String(formData.get("note") ?? "").trim());
  revalidatePath(`/admin/customers/${customerId}`);
}
