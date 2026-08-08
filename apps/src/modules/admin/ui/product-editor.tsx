"use client";

import { useActionState } from "react";
import { formatMoney } from "@/modules/shared/domain";
import { Badge, Button, Card, Field, Input, Textarea } from "@/ui";
import { saveProductAction, saveVariantsAction, type AdminFormState } from "../actions";
import type { EditableProduct } from "../catalog-editing";

const INITIAL: AdminFormState = {};

export interface ProductEditorProps {
  product: EditableProduct;
  locale: string;
}

export function ProductEditor({ product, locale }: ProductEditorProps) {
  const [contentState, saveContent, savingContent] = useActionState(saveProductAction, INITIAL);
  const [variantState, saveVariantRows, savingVariants] = useActionState(
    saveVariantsAction,
    INITIAL
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_26rem]">
      <form action={saveContent} className="flex flex-col gap-5">
        <input type="hidden" name="productId" value={product.id} />

        <Card>
          <h2 className="mb-4 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
            Content
          </h2>
          <div className="flex flex-col gap-4">
            <Field label="Name" required>
              {(props) => <Input {...props} name="name" defaultValue={product.name} required />}
            </Field>
            <Field label="Slug" required hint="Normalised on save; must stay unique per locale">
              {(props) => <Input {...props} name="slug" defaultValue={product.slug} required />}
            </Field>
            <Field label="Summary">
              {(props) => (
                <Textarea {...props} name="summary" rows={2} defaultValue={product.summary ?? ""} />
              )}
            </Field>
            <Field label="Description">
              {(props) => (
                <Textarea
                  {...props}
                  name="description"
                  rows={8}
                  defaultValue={product.description ?? ""}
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
                <Input {...props} name="seoTitle" defaultValue={product.seoTitle ?? ""} />
              )}
            </Field>
            <Field label="SEO description">
              {(props) => (
                <Textarea
                  {...props}
                  name="seoDescription"
                  rows={2}
                  defaultValue={product.seoDescription ?? ""}
                />
              )}
            </Field>
          </div>
        </Card>

        {contentState.error ? (
          <p role="alert" className="text-sm text-[var(--color-critical)]">
            {contentState.error}
          </p>
        ) : null}
        {contentState.ok ? (
          <p role="status" className="text-sm text-[var(--color-positive)]">
            Saved
          </p>
        ) : null}

        <Button type="submit" disabled={savingContent} className="w-fit">
          Save content
        </Button>
      </form>

      <div className="flex flex-col gap-6">
        <Card>
          <h2 className="mb-4 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
            Publication
          </h2>
          <form action={saveContent} className="flex flex-col gap-4">
            <input type="hidden" name="productId" value={product.id} />
            <input type="hidden" name="name" value={product.name} />
            <input type="hidden" name="slug" value={product.slug} />
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-xs font-medium text-[var(--content-muted)]">
                Status
              </legend>
              {(["draft", "active", "archived"] as const).map((status) => (
                <label key={status} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="status"
                    value={status}
                    defaultChecked={product.status === status}
                    className="accent-[var(--accent)]"
                  />
                  {status}
                </label>
              ))}
            </fieldset>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="isFeatured"
                defaultChecked={product.isFeatured}
                className="accent-[var(--accent)]"
              />
              Feature on the home page
            </label>
            <Button type="submit" size="sm" variant="outline" className="w-fit">
              Update
            </Button>
          </form>
        </Card>

        <Card>
          <h2 className="mb-4 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
            Variants
          </h2>
          <form action={saveVariantRows} className="flex flex-col gap-5">
            <input type="hidden" name="productId" value={product.id} />
            {product.variants.map((variant) => (
              <div
                key={variant.id}
                className="flex flex-col gap-2 border-t border-[var(--line)] pt-4 first:border-0 first:pt-0"
              >
                <input type="hidden" name="variantId" value={variant.id} />
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-2xs">{variant.sku}</span>
                  {Object.entries(variant.options).length > 0 ? (
                    <Badge>{Object.values(variant.options).join(" · ")}</Badge>
                  ) : null}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <Field label="Price">
                    {(props) => (
                      <Input
                        {...props}
                        name={`price_${variant.id}`}
                        type="number"
                        step="0.01"
                        min={0}
                        defaultValue={(variant.price.amountMinor / 100).toFixed(2)}
                      />
                    )}
                  </Field>
                  <Field label="Compare at">
                    {(props) => (
                      <Input
                        {...props}
                        name={`compareAt_${variant.id}`}
                        type="number"
                        step="0.01"
                        min={0}
                        defaultValue={
                          variant.compareAtPrice
                            ? (variant.compareAtPrice.amountMinor / 100).toFixed(2)
                            : ""
                        }
                      />
                    )}
                  </Field>
                  <Field label="Stock">
                    {(props) => (
                      <Input
                        {...props}
                        name={`stock_${variant.id}`}
                        type="number"
                        min={0}
                        defaultValue={variant.stockQuantity}
                      />
                    )}
                  </Field>
                </div>
                <label className="flex items-center gap-2 text-2xs text-[var(--content-muted)]">
                  <input
                    type="checkbox"
                    name={`active_${variant.id}`}
                    defaultChecked={variant.isActive}
                    className="accent-[var(--accent)]"
                  />
                  Sellable · currently {formatMoney(variant.price, locale)}
                </label>
              </div>
            ))}

            {variantState.error ? (
              <p role="alert" className="text-sm text-[var(--color-critical)]">
                {variantState.error}
              </p>
            ) : null}
            {variantState.ok ? (
              <p role="status" className="text-sm text-[var(--color-positive)]">
                Saved
              </p>
            ) : null}

            <Button type="submit" size="sm" disabled={savingVariants} className="w-fit">
              Save variants
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
