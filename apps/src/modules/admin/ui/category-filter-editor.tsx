"use client";

import { useActionState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Badge, Button, Card, Field, Input } from "@/ui";
import type { AdminFormState } from "../actions";
import {
  assignCategoryFilterAction,
  removeCategoryFilterAction,
  saveCategoryFiltersAction
} from "../attribute-actions";
import { FILTER_WIDGETS, type CategoryFilterConfig } from "../domain/attributes";

const INITIAL: AdminFormState = {};

/**
 * The filter set of a category is a decision, not a derivation: an operator picks
 * which attributes appear, in what order, and as which control.
 */
export function CategoryFilterEditor({ config }: { config: CategoryFilterConfig }) {
  const [state, save, saving] = useActionState(saveCategoryFiltersAction, INITIAL);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <Card>
        <h2 className="mb-4 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
          Filters shown in {config.categoryName}
        </h2>

        {config.assigned.length === 0 ? (
          <p className="text-sm text-[var(--content-muted)]">
            No filters configured, so this category shows only price, brand and availability.
          </p>
        ) : (
          <form action={save} className="flex flex-col gap-4">
            <input type="hidden" name="categoryId" value={config.categoryId} />
            <ul className="flex flex-col gap-3">
              {config.assigned.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-end gap-3 border-t border-[var(--line)] pt-3 first:border-0 first:pt-0"
                >
                  <input type="hidden" name="filterId" value={row.id} />
                  <div className="min-w-40 flex-1">
                    <p className="text-sm">{row.label}</p>
                    <p className="font-mono text-2xs text-[var(--content-subtle)]">{row.key}</p>
                  </div>
                  <div className="w-32">
                    <Field label="Widget">
                      {() => (
                        <select
                          name={`widget_${row.id}`}
                          defaultValue={row.widget}
                          className="h-10 w-full rounded-md border border-[var(--line-strong)] bg-[var(--surface-raised)] px-2 text-sm"
                        >
                          {FILTER_WIDGETS.map((widget) => (
                            <option key={widget} value={widget}>
                              {widget}
                            </option>
                          ))}
                        </select>
                      )}
                    </Field>
                  </div>
                  <div className="w-20">
                    <Field label="Order">
                      {(props) => (
                        <Input
                          {...props}
                          name={`order_${row.id}`}
                          type="number"
                          min={0}
                          defaultValue={row.sortOrder}
                        />
                      )}
                    </Field>
                  </div>
                  <label className="flex items-center gap-2 pb-6 text-2xs text-[var(--content-muted)]">
                    <input
                      type="checkbox"
                      name={`collapsed_${row.id}`}
                      defaultChecked={row.isCollapsedByDefault}
                      className="accent-[var(--accent)]"
                    />
                    Collapsed
                  </label>
                  <div className="pb-6">
                    <RemoveFilterButton categoryId={config.categoryId} filterId={row.id} />
                  </div>
                </li>
              ))}
            </ul>

            {state.error ? (
              <p role="alert" className="text-sm text-[var(--color-critical)]">
                {state.error}
              </p>
            ) : null}
            <div className="flex items-center gap-3">
              <Button type="submit" size="sm" disabled={saving} className="w-fit">
                Save order and widgets
              </Button>
              {state.ok ? (
                <span role="status" className="text-2xs text-[var(--color-positive)]">
                  Saved
                </span>
              ) : null}
            </div>
          </form>
        )}
      </Card>

      <Card>
        <h2 className="mb-1 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
          Available here
        </h2>
        <p className="mb-4 text-2xs text-[var(--content-muted)]">
          Only attributes products in this branch actually carry.
        </p>
        {config.available.length === 0 ? (
          <p className="text-sm text-[var(--content-muted)]">Nothing left to add.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {config.available.map((attribute) => (
              <li key={attribute.id}>
                <form
                  action={assignCategoryFilterAction}
                  className="flex items-center gap-2 text-sm"
                >
                  <input type="hidden" name="categoryId" value={config.categoryId} />
                  <input type="hidden" name="attributeId" value={attribute.id} />
                  <span className="flex-1">{attribute.label}</span>
                  <Badge tone="neutral">{attribute.usageCount}</Badge>
                  <Button type="submit" size="icon-sm" variant="ghost" aria-label="Add filter">
                    <Plus />
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function RemoveFilterButton({ categoryId, filterId }: { categoryId: string; filterId: string }) {
  return (
    <form action={removeCategoryFilterAction}>
      <input type="hidden" name="categoryId" value={categoryId} />
      <input type="hidden" name="filterId" value={filterId} />
      <button
        type="submit"
        aria-label="Remove filter"
        className="rounded-sm p-1.5 text-[var(--content-subtle)] hover:bg-[var(--surface-sunken)] hover:text-[var(--content)]"
      >
        <Trash2 className="size-3.5" />
      </button>
    </form>
  );
}
