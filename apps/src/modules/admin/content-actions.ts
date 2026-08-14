"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AppError, slugify } from "@/modules/shared";
import { requireStaff } from "@/modules/identity";
import {
  createArticle,
  createFaqEntry,
  createPage,
  deleteArticle,
  deleteFaqEntry,
  deletePage,
  saveArticle,
  saveFaqEntry,
  savePage
} from "./content-editing";
import type { AdminFormState } from "./actions";
import { DEFAULT_LOCALE as LOCALE } from "@/i18n";

const STATE = z.enum(["draft", "published"]);

function optional(value: FormDataEntryValue | null): string | undefined {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : undefined;
}

function toState(error: unknown): AdminFormState {
  if (error instanceof AppError) return { error: error.message };
  if (error instanceof z.ZodError) {
    return { error: error.issues[0]?.message ?? "Invalid input" };
  }
  return { error: "Could not save — the slug may already be in use." };
}

function articleInput(formData: FormData) {
  return {
    title: z
      .string()
      .min(3)
      .max(200)
      .parse(String(formData.get("title") ?? "").trim()),
    slug: slugify(String(formData.get("slug") ?? formData.get("title") ?? "")),
    body: z
      .string()
      .min(10)
      .max(200_000)
      .parse(String(formData.get("body") ?? "").trim()),
    state: STATE.parse(formData.get("state")),
    ...(optional(formData.get("excerpt")) ? { excerpt: optional(formData.get("excerpt")) } : {}),
    ...(optional(formData.get("authorName"))
      ? { authorName: optional(formData.get("authorName")) }
      : {}),
    ...(optional(formData.get("readingMinutes"))
      ? {
          readingMinutes: z.coerce
            .number()
            .int()
            .min(1)
            .max(120)
            .parse(formData.get("readingMinutes"))
        }
      : {}),
    ...(optional(formData.get("seoTitle")) ? { seoTitle: optional(formData.get("seoTitle")) } : {}),
    ...(optional(formData.get("seoDescription"))
      ? { seoDescription: optional(formData.get("seoDescription")) }
      : {})
  };
}

export async function createArticleAction(
  _state: AdminFormState,
  formData: FormData
): Promise<AdminFormState> {
  await requireStaff();
  let id: string;
  try {
    id = await createArticle(LOCALE, articleInput(formData));
  } catch (error) {
    return toState(error);
  }
  revalidatePath("/admin/content/articles");
  redirect(`/admin/content/articles/${id}`);
}

export async function saveArticleAction(
  _state: AdminFormState,
  formData: FormData
): Promise<AdminFormState> {
  await requireStaff();
  try {
    const id = z.string().uuid().parse(formData.get("id"));
    await saveArticle(id, LOCALE, articleInput(formData));
    revalidatePath("/admin/content/articles");
    revalidatePath("/journal");
  } catch (error) {
    return toState(error);
  }
  return { ok: true };
}

export async function deleteArticleAction(formData: FormData): Promise<void> {
  await requireStaff();
  await deleteArticle(z.string().uuid().parse(formData.get("id")));
  revalidatePath("/admin/content/articles");
  redirect("/admin/content/articles");
}

function pageInput(formData: FormData) {
  return {
    title: z
      .string()
      .min(2)
      .max(200)
      .parse(String(formData.get("title") ?? "").trim()),
    slug: slugify(String(formData.get("slug") ?? formData.get("title") ?? "")),
    body: z
      .string()
      .min(10)
      .max(200_000)
      .parse(String(formData.get("body") ?? "").trim()),
    state: STATE.parse(formData.get("state")),
    showInFooter: formData.get("showInFooter") === "on",
    sortOrder: z.coerce
      .number()
      .int()
      .min(0)
      .max(999)
      .parse(formData.get("sortOrder") ?? 0),
    ...(optional(formData.get("seoTitle")) ? { seoTitle: optional(formData.get("seoTitle")) } : {}),
    ...(optional(formData.get("seoDescription"))
      ? { seoDescription: optional(formData.get("seoDescription")) }
      : {})
  };
}

export async function createPageAction(
  _state: AdminFormState,
  formData: FormData
): Promise<AdminFormState> {
  await requireStaff();
  let id: string;
  try {
    id = await createPage(LOCALE, pageInput(formData));
  } catch (error) {
    return toState(error);
  }
  revalidatePath("/admin/content/pages");
  redirect(`/admin/content/pages/${id}`);
}

export async function savePageAction(
  _state: AdminFormState,
  formData: FormData
): Promise<AdminFormState> {
  await requireStaff();
  try {
    const id = z.string().uuid().parse(formData.get("id"));
    await savePage(id, LOCALE, pageInput(formData));
    revalidatePath("/admin/content/pages");
    revalidatePath(`/page/${pageInput(formData).slug}`);
  } catch (error) {
    return toState(error);
  }
  return { ok: true };
}

export async function deletePageAction(formData: FormData): Promise<void> {
  await requireStaff();
  await deletePage(z.string().uuid().parse(formData.get("id")));
  revalidatePath("/admin/content/pages");
  redirect("/admin/content/pages");
}

export async function saveFaqEntryAction(
  _state: AdminFormState,
  formData: FormData
): Promise<AdminFormState> {
  await requireStaff();
  try {
    const id = z.string().uuid().parse(formData.get("id"));
    await saveFaqEntry(id, LOCALE, {
      question: z
        .string()
        .min(5)
        .max(300)
        .parse(String(formData.get("question") ?? "").trim()),
      answer: z
        .string()
        .min(5)
        .max(5000)
        .parse(String(formData.get("answer") ?? "").trim()),
      state: STATE.parse(formData.get("state")),
      sortOrder: z.coerce
        .number()
        .int()
        .min(0)
        .max(999)
        .parse(formData.get("sortOrder") ?? 0)
    });
    revalidatePath("/admin/content/faq");
    revalidatePath("/faq");
  } catch (error) {
    return toState(error);
  }
  return { ok: true };
}

export async function createFaqEntryAction(
  _state: AdminFormState,
  formData: FormData
): Promise<AdminFormState> {
  await requireStaff();
  try {
    await createFaqEntry(z.string().uuid().parse(formData.get("groupId")), LOCALE, {
      question: z
        .string()
        .min(5)
        .max(300)
        .parse(String(formData.get("question") ?? "").trim()),
      answer: z
        .string()
        .min(5)
        .max(5000)
        .parse(String(formData.get("answer") ?? "").trim())
    });
    revalidatePath("/admin/content/faq");
  } catch (error) {
    return toState(error);
  }
  return { ok: true };
}

export async function deleteFaqEntryAction(formData: FormData): Promise<void> {
  await requireStaff();
  await deleteFaqEntry(z.string().uuid().parse(formData.get("id")));
  revalidatePath("/admin/content/faq");
}
