"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/modules/identity";
import { setSubmissionStatus } from "..";

const schema = z.object({
  id: z.string().uuid(),
  status: z.enum(["new", "in_progress", "closed"])
});

export async function setSubmissionStatusAction(formData: FormData): Promise<void> {
  const viewer = await requireStaff();
  const parsed = schema.parse({ id: formData.get("id"), status: formData.get("status") });
  await setSubmissionStatus(parsed.id, parsed.status, viewer.email);
  revalidatePath("/admin/submissions");
}
