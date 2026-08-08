import type { AttributeType, FilterWidget } from "@/modules/catalog";

export interface AdminAttributeOption {
  readonly id: string;
  readonly value: string;
  readonly label: string;
  readonly hexColor?: string;
  readonly sortOrder: number;
  readonly usageCount: number;
}

export interface AdminAttribute {
  readonly id: string;
  readonly key: string;
  readonly type: AttributeType;
  readonly unit?: string;
  readonly label: string;
  readonly defaultWidget: FilterWidget;
  readonly isFilterable: boolean;
  readonly isComparable: boolean;
  readonly showInSpecs: boolean;
  readonly sortOrder: number;
  /** How many active products actually carry a value for this key. */
  readonly usageCount: number;
  readonly options: readonly AdminAttributeOption[];
}

export interface AttributeInput {
  readonly key: string;
  readonly type: AttributeType;
  readonly label: string;
  readonly unit?: string;
  readonly defaultWidget: FilterWidget;
  readonly isFilterable: boolean;
  readonly isComparable: boolean;
  readonly showInSpecs: boolean;
  readonly sortOrder: number;
}

export interface CategoryFilterRow {
  readonly id: string;
  readonly attributeId: string;
  readonly key: string;
  readonly label: string;
  readonly widget: FilterWidget;
  readonly sortOrder: number;
  readonly isCollapsedByDefault: boolean;
}

export interface CategoryFilterConfig {
  readonly categoryId: string;
  readonly categoryName: string;
  readonly assigned: readonly CategoryFilterRow[];
  readonly available: readonly { id: string; key: string; label: string; usageCount: number }[];
}

export const ATTRIBUTE_TYPES: readonly AttributeType[] = ["text", "number", "boolean", "option"];

export const FILTER_WIDGETS: readonly FilterWidget[] = [
  "checkbox",
  "range",
  "toggle",
  "select",
  "color"
];
