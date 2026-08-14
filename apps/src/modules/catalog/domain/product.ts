import type { Money } from "@/modules/shared/domain/money";
import type { Availability } from "./availability";
import type { FilterWidget } from "./attribute";

export interface ProductCard {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly summary?: string;
  readonly brandName?: string;
  readonly categorySlug: string;
  readonly price?: Money;
  readonly compareAtPrice?: Money;
  readonly inStock: boolean;
  readonly imageUrl?: string;
  readonly blurDataUrl?: string;
  readonly isFeatured: boolean;
}

/**
 * A typeahead answer: the first few matches plus how many exist in total, so
 * the dropdown can offer the full result page without a second query.
 */
export interface SearchSuggestions {
  readonly query: string;
  readonly items: readonly ProductCard[];
  readonly total: number;
}

export interface ProductImage {
  readonly url: string;
  readonly width?: number;
  readonly height?: number;
  readonly blurDataUrl?: string;
}

export interface VariantView {
  readonly id: string;
  readonly sku: string;
  readonly options: Readonly<Record<string, string>>;
  readonly price: Money;
  readonly compareAtPrice?: Money;
  /**
   * What the shopper is told. The raw count stays on the server: this object is
   * serialised into a client component.
   */
  readonly availability: Availability;
  readonly weightGrams: number;
}

export interface SpecificationView {
  readonly key: string;
  readonly label: string;
  readonly unit?: string;
  readonly displayValue: string;
}

export interface ProductDetail {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly summary?: string;
  readonly description?: string;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
  readonly brandId?: string;
  readonly brandName?: string;
  readonly brandSlug?: string;
  readonly categoryId: string;
  readonly categorySlug: string;
  readonly categoryName: string;
  readonly categoryPath: readonly BreadcrumbNode[];
  readonly images: readonly ProductImage[];
  readonly variants: readonly VariantView[];
  readonly specifications: readonly SpecificationView[];
  readonly attributes: Readonly<Record<string, unknown>>;
  readonly averageRating?: number;
  readonly reviewCount: number;
}

export interface BreadcrumbNode {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
}

export interface FacetValue {
  readonly value: string;
  readonly label: string;
  readonly count: number;
  readonly hexColor?: string;
  readonly selected: boolean;
}

export interface Facet {
  readonly key: string;
  readonly label: string;
  readonly widget: FilterWidget;
  readonly unit?: string;
  readonly collapsedByDefault: boolean;
  readonly values: readonly FacetValue[];
  /** Present for range widgets: the bounds available under the other filters. */
  readonly bounds?: { readonly min: number; readonly max: number };
}

export interface ComparisonRow {
  readonly key: string;
  readonly label: string;
  readonly unit?: string;
  /** One entry per compared product, in the same order. */
  readonly values: readonly (string | undefined)[];
}
