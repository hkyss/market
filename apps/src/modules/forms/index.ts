import { sql } from "drizzle-orm";
import { z } from "zod";
import { db, outbox, systemClock, toDate } from "@/modules/shared";

export type FormType =
  "contact" | "callback" | "product_question" | "back_in_stock" | "price_drop" | "trade_in";

export type SubmissionStatus = "new" | "in_progress" | "closed";

const base = {
  name: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().max(40).optional()
};

/**
 * One schema per form type. Adding a form means adding an entry here and a
 * component; storage, the admin list and the status workflow already exist.
 */
export const FORM_SCHEMAS = {
  contact: z.object({ ...base, message: z.string().min(5).max(4000) }),
  callback: z.object({ name: base.name, phone: z.string().min(5).max(40) }),
  product_question: z.object({
    ...base,
    productSlug: z.string().min(1),
    message: z.string().min(5).max(4000)
  }),
  back_in_stock: z.object({ email: base.email, variantSku: z.string().min(1) }),
  price_drop: z.object({ email: base.email, variantSku: z.string().min(1) }),
  trade_in: z.object({
    ...base,
    instrument: z.string().min(2).max(200),
    condition: z.enum(["mint", "good", "playable", "project"]),
    message: z.string().max(4000).optional()
  })
} as const satisfies Record<FormType, z.ZodTypeAny>;

export type SubmissionPayload<T extends FormType> = z.infer<(typeof FORM_SCHEMAS)[T]>;

export interface SubmissionRow {
  readonly id: string;
  readonly type: FormType;
  readonly status: SubmissionStatus;
  readonly payload: Record<string, unknown>;
  readonly email?: string;
  readonly phone?: string;
  readonly createdAt: Date;
  readonly staffNote?: string;
}

interface Row extends Record<string, unknown> {
  id: string;
  type: FormType;
  status: SubmissionStatus;
  payload: Record<string, unknown>;
  email: string | null;
  phone: string | null;
  created_at: Date;
  staff_note: string | null;
}

export async function recordSubmission<T extends FormType>(
  type: T,
  payload: SubmissionPayload<T>,
  context: { locale: string; pageUrl?: string }
): Promise<void> {
  const data = payload as Record<string, unknown>;
  await db().transaction(async (tx) => {
    const rows = await tx.execute<{ id: string }>(sql`
      INSERT INTO form_submission (type, payload, email, phone, locale, page_url)
      VALUES (${type}::form_type, ${JSON.stringify(payload)}::jsonb,
              ${(data.email as string) ?? null}, ${(data.phone as string) ?? null},
              ${context.locale}, ${context.pageUrl ?? null})
      RETURNING id
    `);
    const id = rows[0]?.id;
    if (!id) return;
    await outbox(tx).append(
      [{ name: "submission.received", payload: { submissionId: id, type } }],
      systemClock.now()
    );
  });
}

export async function listSubmissions(
  status?: SubmissionStatus,
  type?: FormType
): Promise<SubmissionRow[]> {
  const rows = await db().execute<Row>(sql`
    SELECT id, type, status, payload, email, phone, created_at, staff_note
    FROM form_submission
    WHERE ${status ? sql`status = ${status}::submission_status` : sql`TRUE`}
      AND ${type ? sql`type = ${type}::form_type` : sql`TRUE`}
    ORDER BY created_at DESC
    LIMIT 200
  `);

  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    status: row.status,
    payload: row.payload,
    createdAt: toDate(row.created_at),
    ...(row.email ? { email: row.email } : {}),
    ...(row.phone ? { phone: row.phone } : {}),
    ...(row.staff_note ? { staffNote: row.staff_note } : {})
  }));
}

export async function setSubmissionStatus(
  id: string,
  status: SubmissionStatus,
  handledBy: string
): Promise<void> {
  await db().execute(sql`
    UPDATE form_submission SET status = ${status}::submission_status,
      handled_by = ${handledBy}, handled_at = now(), updated_at = now()
    WHERE id = ${id}::uuid
  `);
}
export type { FormResult } from "./application/actions";
export { submitFormAction } from "./application/actions";
export { notifyBackInStock, notifyPriceDrop } from "./application/back-in-stock";
export { HONEYPOT_FIELD } from "./domain/honeypot";
export { setSubmissionStatusAction } from "./application/moderation-actions";
