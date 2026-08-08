"use client";

import { useActionState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Badge, Button, Card, Field, Input } from "@/ui";
import type { AdminFormState } from "../actions";
import {
  addOptionAction,
  createAttributeAction,
  deleteAttributeAction,
  deleteOptionAction,
  updateAttributeAction
} from "../attribute-actions";
import { ATTRIBUTE_TYPES, FILTER_WIDGETS, type AdminAttribute } from "../domain/attributes";

const INITIAL: AdminFormState = {};

function Flags({ attribute }: { attribute?: AdminAttribute }) {
  const flags = [
    { name: "isFilterable", label: "Filterable", value: attribute?.isFilterable ?? true },
    { name: "isComparable", label: "Comparable", value: attribute?.isComparable ?? true },
    { name: "showInSpecs", label: "In specifications", value: attribute?.showInSpecs ?? true }
  ];
  return (
    <div className="flex flex-wrap gap-4">
      {flags.map((flag) => (
        <label key={flag.name} className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name={flag.name}
            defaultChecked={flag.value}
            className="accent-[var(--accent)]"
          />
          {flag.label}
        </label>
      ))}
    </div>
  );
}

function WidgetSelect({ value }: { value?: string }) {
  return (
    <select
      name="defaultWidget"
      defaultValue={value ?? "checkbox"}
      className="h-10 w-full rounded-md border border-[var(--line-strong)] bg-[var(--surface-raised)] px-3 text-sm"
    >
      {FILTER_WIDGETS.map((widget) => (
        <option key={widget} value={widget}>
          {widget}
        </option>
      ))}
    </select>
  );
}

export function NewAttributeForm() {
  const [state, action, pending] = useActionState(createAttributeAction, INITIAL);

  return (
    <Card>
      <h2 className="mb-4 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
        Add an attribute
      </h2>
      <form action={action} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Key" required hint="Immutable: product values are stored under it">
            {(props) => <Input {...props} name="key" placeholder="scale_length_mm" required />}
          </Field>
          <Field label="Label" required>
            {(props) => <Input {...props} name="label" placeholder="Scale length" required />}
          </Field>
          <Field label="Type" required hint="Immutable once products carry values">
            {() => (
              <select
                name="type"
                defaultValue="option"
                className="h-10 w-full rounded-md border border-[var(--line-strong)] bg-[var(--surface-raised)] px-3 text-sm"
              >
                {ATTRIBUTE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Filter widget" required>
            {() => <WidgetSelect />}
          </Field>
          <Field label="Unit" hint="Shown after numeric values">
            {(props) => <Input {...props} name="unit" placeholder="mm" />}
          </Field>
          <Field label="Position">
            {(props) => (
              <Input {...props} name="sortOrder" type="number" min={0} defaultValue={0} />
            )}
          </Field>
        </div>
        <Flags />
        {state.error ? (
          <p role="alert" className="text-sm text-[var(--color-critical)]">
            {state.error}
          </p>
        ) : null}
        <Button type="submit" disabled={pending} className="w-fit">
          <Plus />
          Add attribute
        </Button>
      </form>
    </Card>
  );
}

export function AttributeRow({ attribute }: { attribute: AdminAttribute }) {
  const [saveState, save, saving] = useActionState(updateAttributeAction, INITIAL);
  const [deleteState, remove, deleting] = useActionState(deleteAttributeAction, INITIAL);
  const [optionState, addOption, addingOption] = useActionState(addOptionAction, INITIAL);
  const [removeOptionState, removeOption] = useActionState(deleteOptionAction, INITIAL);

  const error =
    saveState.error ?? deleteState.error ?? optionState.error ?? removeOptionState.error;

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="font-mono text-sm">{attribute.key}</span>
        <Badge>{attribute.type}</Badge>
        <Badge tone={attribute.usageCount > 0 ? "accent" : "neutral"}>
          {attribute.usageCount} products
        </Badge>
        {!attribute.isFilterable ? <Badge tone="neutral">not filterable</Badge> : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form action={save} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={attribute.id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Label" required>
              {(props) => <Input {...props} name="label" defaultValue={attribute.label} required />}
            </Field>
            <Field label="Unit">
              {(props) => <Input {...props} name="unit" defaultValue={attribute.unit ?? ""} />}
            </Field>
            <Field label="Filter widget" required>
              {() => <WidgetSelect value={attribute.defaultWidget} />}
            </Field>
            <Field label="Position">
              {(props) => (
                <Input
                  {...props}
                  name="sortOrder"
                  type="number"
                  min={0}
                  defaultValue={attribute.sortOrder}
                />
              )}
            </Field>
          </div>
          <Flags attribute={attribute} />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={saving} className="w-fit">
              Save
            </Button>
            {saveState.ok ? (
              <span role="status" className="self-center text-2xs text-[var(--color-positive)]">
                Saved
              </span>
            ) : null}
          </div>
        </form>

        {attribute.type === "option" || attribute.type === "text" ? (
          <div className="flex flex-col gap-3">
            <p className="text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
              Options
            </p>
            {attribute.options.length === 0 ? (
              <p className="text-sm text-[var(--content-muted)]">None yet.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {attribute.options.map((option) => (
                  <li key={option.id} className="flex items-center gap-2 text-sm">
                    {option.hexColor ? (
                      <span
                        aria-hidden
                        className="size-3.5 shrink-0 rounded-full border border-[var(--line-strong)]"
                        style={{ backgroundColor: option.hexColor }}
                      />
                    ) : null}
                    <span>{option.label}</span>
                    <span className="font-mono text-2xs text-[var(--content-subtle)]">
                      {option.value}
                    </span>
                    <Badge tone="neutral" className="ml-auto">
                      {option.usageCount}
                    </Badge>
                    <form action={removeOption}>
                      <input type="hidden" name="optionId" value={option.id} />
                      <button
                        type="submit"
                        aria-label={`Delete ${option.label}`}
                        disabled={option.usageCount > 0}
                        className="rounded-sm p-1 text-[var(--content-subtle)] hover:bg-[var(--surface-sunken)] disabled:opacity-30"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}

            <form action={addOption} className="flex items-end gap-2">
              <input type="hidden" name="attributeId" value={attribute.id} />
              <Field label="Value">
                {(props) => <Input {...props} name="value" placeholder="sunburst" />}
              </Field>
              <Field label="Label">
                {(props) => <Input {...props} name="label" placeholder="Sunburst" />}
              </Field>
              {attribute.defaultWidget === "color" ? (
                <Field label="Colour">
                  {(props) => <Input {...props} name="hexColor" placeholder="#a5642a" />}
                </Field>
              ) : null}
              <Button type="submit" size="sm" variant="outline" disabled={addingOption}>
                <Plus />
              </Button>
            </form>
          </div>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mt-4 text-sm text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}

      <form action={remove} className="mt-4 border-t border-[var(--line)] pt-4">
        <input type="hidden" name="id" value={attribute.id} />
        <Button
          type="submit"
          size="sm"
          variant="ghost"
          disabled={deleting || attribute.usageCount > 0}
          title={
            attribute.usageCount > 0
              ? "Clear this attribute from every product before deleting it"
              : undefined
          }
        >
          <Trash2 />
          Delete attribute
        </Button>
      </form>
    </Card>
  );
}
