"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AppError } from "@/modules/shared";
import { requireStaff } from "@/modules/identity";
import {
  changeOrderStatus,
  saveStaffNote,
  setPaymentStatus
} from "../infrastructure/order-repository";

const statusSchema = z.object({
  orderId: z.string().uuid(),
  number: z.string().min(1),
  status: z.enum([
    "pending",
    "confirmed",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
    "refunded"
  ]),
  note: z.string().max(500).optional()
});

export interface AdminActionState {
  readonly error?: string;
}

/** Every back-office mutation re-checks the role; the layout guard is not the gate. */
export async function changeOrderStatusAction(
  _state: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const viewer = await requireStaff();
  const parsed = statusSchema.safeParse({
    orderId: formData.get("orderId"),
    number: formData.get("number"),
    status: formData.get("status"),
    note: String(formData.get("note") ?? "").trim() || undefined
  });
  if (!parsed.success) return { error: "Invalid status change" };

  try {
    await changeOrderStatus(
      parsed.data.orderId,
      parsed.data.status,
      viewer.email,
      parsed.data.note
    );
  } catch (error) {
    if (error instanceof AppError) return { error: error.message };
    throw error;
  }

  revalidatePath(`/admin/orders/${parsed.data.number}`);
  revalidatePath("/admin/orders");
  return {};
}

export async function markPaidAction(formData: FormData): Promise<void> {
  await requireStaff();
  const orderId = z.string().uuid().parse(formData.get("orderId"));
  const number = String(formData.get("number") ?? "");
  await setPaymentStatus(orderId, "paid");
  revalidatePath(`/admin/orders/${number}`);
}

export async function saveStaffNoteAction(formData: FormData): Promise<void> {
  await requireStaff();
  const orderId = z.string().uuid().parse(formData.get("orderId"));
  const number = String(formData.get("number") ?? "");
  await saveStaffNote(orderId, String(formData.get("note") ?? ""));
  revalidatePath(`/admin/orders/${number}`);
}
