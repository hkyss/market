"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/modules/identity";
import { moderateReview } from "..";

const schema = z.object({
  reviewId: z.string().uuid(),
  status: z.enum(["approved", "rejected"])
});

export async function moderateReviewAction(formData: FormData): Promise<void> {
  const viewer = await requireStaff();
  const parsed = schema.parse({
    reviewId: formData.get("reviewId"),
    status: formData.get("status")
  });
  await moderateReview(parsed.reviewId, parsed.status, viewer.email);
  revalidatePath("/admin/reviews");
}
