"use client";

import { useActionState, type ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Badge, Button, Card, Field, Input, Textarea } from "@/ui";
import type { AdminFormState } from "../actions";
import {
  createArticleAction,
  createFaqEntryAction,
  createPageAction,
  saveArticleAction,
  saveFaqEntryAction,
  savePageAction
} from "../content-actions";
import type {
  AdminArticleDraft,
  AdminFaqEntry,
  AdminPageDraft,
  PublishState
} from "../content-editing";

const INITIAL: AdminFormState = {};

function StateRadios({ value }: { value?: PublishState }) {
  return (
    <fieldset className="flex gap-4">
      <legend className="mb-1 text-xs font-medium text-[var(--content-muted)]">State</legend>
      {(["draft", "published"] as const).map((state) => (
        <label key={state} className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="state"
            value={state}
            defaultChecked={(value ?? "draft") === state}
            className="accent-[var(--accent)]"
          />
          {state}
        </label>
      ))}
    </fieldset>
  );
}

function Outcome({ state }: { state: AdminFormState }) {
  if (state.error) {
    return (
      <p role="alert" className="text-sm text-[var(--color-critical)]">
        {state.error}
      </p>
    );
  }
  if (state.ok) {
    return (
      <p role="status" className="text-sm text-[var(--color-positive)]">
        Saved
      </p>
    );
  }
  return null;
}

export function ArticleEditor({
  article,
  footer
}: {
  article?: AdminArticleDraft;
  footer?: ReactNode;
}) {
  const [state, action, pending] = useActionState(
    article ? saveArticleAction : createArticleAction,
    INITIAL
  );

  return (
    <form action={action} className="grid gap-6 xl:grid-cols-[1fr_20rem]">
      {article ? <input type="hidden" name="id" value={article.id} /> : null}

      <Card>
        <div className="flex flex-col gap-4">
          <Field label="Title" required>
            {(props) => <Input {...props} name="title" defaultValue={article?.title} required />}
          </Field>
          <Field label="Slug" hint="Left blank, it is derived from the title">
            {(props) => <Input {...props} name="slug" defaultValue={article?.slug} />}
          </Field>
          <Field label="Excerpt" hint="Shown in the journal list and as the meta description">
            {(props) => (
              <Textarea {...props} name="excerpt" rows={2} defaultValue={article?.excerpt ?? ""} />
            )}
          </Field>
          <Field label="Body" required hint="Blank lines separate paragraphs">
            {(props) => (
              <Textarea {...props} name="body" rows={18} defaultValue={article?.body} required />
            )}
          </Field>
        </div>
      </Card>

      <div className="flex flex-col gap-6">
        <Card>
          <div className="flex flex-col gap-4">
            <StateRadios value={article?.state} />
            <Field label="Author">
              {(props) => (
                <Input {...props} name="authorName" defaultValue={article?.authorName ?? ""} />
              )}
            </Field>
            <Field label="Reading minutes">
              {(props) => (
                <Input
                  {...props}
                  name="readingMinutes"
                  type="number"
                  min={1}
                  defaultValue={article?.readingMinutes ?? ""}
                />
              )}
            </Field>
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
            Search appearance
          </h2>
          <div className="flex flex-col gap-4">
            <Field label="SEO title">
              {(props) => (
                <Input {...props} name="seoTitle" defaultValue={article?.seoTitle ?? ""} />
              )}
            </Field>
            <Field label="SEO description">
              {(props) => (
                <Textarea
                  {...props}
                  name="seoDescription"
                  rows={2}
                  defaultValue={article?.seoDescription ?? ""}
                />
              )}
            </Field>
          </div>
        </Card>

        <Outcome state={state} />
        <Button type="submit" disabled={pending} className="w-fit">
          {article ? "Save article" : "Create article"}
        </Button>
        {footer}
      </div>
    </form>
  );
}

export function PageEditor({ page, footer }: { page?: AdminPageDraft; footer?: ReactNode }) {
  const [state, action, pending] = useActionState(
    page ? savePageAction : createPageAction,
    INITIAL
  );

  return (
    <form action={action} className="grid gap-6 xl:grid-cols-[1fr_20rem]">
      {page ? <input type="hidden" name="id" value={page.id} /> : null}

      <Card>
        <div className="flex flex-col gap-4">
          <Field label="Title" required>
            {(props) => <Input {...props} name="title" defaultValue={page?.title} required />}
          </Field>
          <Field label="Slug" hint="The page is served at /page/<slug>">
            {(props) => <Input {...props} name="slug" defaultValue={page?.slug} />}
          </Field>
          <Field label="Body" required>
            {(props) => (
              <Textarea {...props} name="body" rows={20} defaultValue={page?.body} required />
            )}
          </Field>
        </div>
      </Card>

      <div className="flex flex-col gap-6">
        <Card>
          <div className="flex flex-col gap-4">
            <StateRadios value={page?.state} />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="showInFooter"
                defaultChecked={page?.showInFooter ?? true}
                className="accent-[var(--accent)]"
              />
              Link from the footer
            </label>
            <Field label="Position">
              {(props) => (
                <Input
                  {...props}
                  name="sortOrder"
                  type="number"
                  min={0}
                  defaultValue={page?.sortOrder ?? 0}
                />
              )}
            </Field>
            <Field label="SEO title">
              {(props) => <Input {...props} name="seoTitle" defaultValue={page?.seoTitle ?? ""} />}
            </Field>
            <Field label="SEO description">
              {(props) => (
                <Textarea
                  {...props}
                  name="seoDescription"
                  rows={2}
                  defaultValue={page?.seoDescription ?? ""}
                />
              )}
            </Field>
          </div>
        </Card>

        <Outcome state={state} />
        <Button type="submit" disabled={pending} className="w-fit">
          {page ? "Save page" : "Create page"}
        </Button>
        {footer}
      </div>
    </form>
  );
}

export function FaqEntryEditor({ entry }: { entry: AdminFaqEntry }) {
  const [state, action, pending] = useActionState(saveFaqEntryAction, INITIAL);

  return (
    <Card>
      <form action={action} className="flex flex-col gap-3">
        <input type="hidden" name="id" value={entry.id} />
        <div className="flex items-center gap-2">
          <Badge tone="neutral">{entry.groupName}</Badge>
          <Badge tone={entry.state === "published" ? "positive" : "caution"}>{entry.state}</Badge>
        </div>
        <Field label="Question" required>
          {(props) => <Input {...props} name="question" defaultValue={entry.question} required />}
        </Field>
        <Field label="Answer" required>
          {(props) => (
            <Textarea {...props} name="answer" rows={3} defaultValue={entry.answer} required />
          )}
        </Field>
        <div className="flex flex-wrap items-end gap-4">
          <StateRadios value={entry.state} />
          <div className="w-24">
            <Field label="Order">
              {(props) => (
                <Input
                  {...props}
                  name="sortOrder"
                  type="number"
                  min={0}
                  defaultValue={entry.sortOrder}
                />
              )}
            </Field>
          </div>
          <Button type="submit" size="sm" disabled={pending} className="mb-6">
            Save
          </Button>
        </div>
        <Outcome state={state} />
      </form>
    </Card>
  );
}

export function NewFaqEntryForm({ groups }: { groups: readonly { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createFaqEntryAction, INITIAL);

  return (
    <Card>
      <h2 className="mb-4 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
        Add a question
      </h2>
      <form action={action} className="flex flex-col gap-3">
        <Field label="Group" required>
          {() => (
            <select
              name="groupId"
              className="h-10 w-full rounded-md border border-[var(--line-strong)] bg-[var(--surface-raised)] px-3 text-sm"
            >
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Question" required>
          {(props) => <Input {...props} name="question" required />}
        </Field>
        <Field label="Answer" required>
          {(props) => <Textarea {...props} name="answer" rows={3} required />}
        </Field>
        <Outcome state={state} />
        <Button type="submit" size="sm" disabled={pending} className="w-fit">
          <Plus />
          Add
        </Button>
      </form>
    </Card>
  );
}

export function DeleteContentButton({
  action,
  id,
  label
}: {
  action: (formData: FormData) => Promise<void>;
  id: string;
  label: string;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" size="sm" variant="ghost">
        <Trash2 />
        {label}
      </Button>
    </form>
  );
}
