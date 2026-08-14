"use server";

import { headers } from "next/headers";
import { FORM_SCHEMAS, recordSubmission, type FormType } from "..";
import { HONEYPOT_FIELD } from "../domain/honeypot";
import { DEFAULT_LOCALE as LOCALE } from "@/i18n";

export interface FormResult {
  readonly ok: boolean;
  readonly message?: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;
}

/**
 * One entry point for every form type. The type selects its schema, so a new
 * form needs no new action, no new table and no new admin screen.
 */
export async function submitFormAction(type: FormType, formData: FormData): Promise<FormResult> {
  // Bots fill hidden fields; humans never see this one.
  if (String(formData.get(HONEYPOT_FIELD) ?? "").length > 0) return { ok: true };

  const schema = FORM_SCHEMAS[type];
  if (!schema) return { ok: false, message: "Unknown form" };

  const raw: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (key === HONEYPOT_FIELD) continue;
    const text = String(value).trim();
    if (text.length > 0) raw[key] = text;
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, message: "Please correct the highlighted fields.", fieldErrors };
  }

  const referer = (await headers()).get("referer");
  await recordSubmission(type, parsed.data as never, {
    locale: LOCALE,
    ...(referer ? { pageUrl: referer } : {})
  });

  return { ok: true };
}
