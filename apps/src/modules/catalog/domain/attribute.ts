export type AttributeType = "text" | "number" | "boolean" | "option";

export type FilterWidget = "checkbox" | "range" | "toggle" | "select" | "color";

export interface AttributeDefinitionView {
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
  readonly options: readonly AttributeOptionView[];
}

export interface AttributeOptionView {
  readonly id: string;
  readonly value: string;
  readonly label: string;
  readonly hexColor?: string;
  readonly sortOrder: number;
}

/** Option attributes hold arrays so one product can carry several values. */
export function normalizeAttributeValue(type: AttributeType, raw: unknown): unknown {
  if (type === "option" || type === "text") {
    if (Array.isArray(raw)) return raw.map(String);
    return raw === null || raw === undefined || raw === "" ? [] : [String(raw)];
  }
  if (type === "number") {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return Boolean(raw);
}

export function displayAttributeValue(
  definition: AttributeDefinitionView,
  raw: unknown,
  yesNo: readonly [string, string] = ["Yes", "No"]
): string {
  if (raw === null || raw === undefined) return "—";
  if (definition.type === "boolean") return raw ? yesNo[0] : yesNo[1];
  if (definition.type === "number") {
    return definition.unit ? `${String(raw)} ${definition.unit}` : String(raw);
  }
  const values = Array.isArray(raw) ? raw : [raw];
  const labels = values.map((value) => {
    const option = definition.options.find((entry) => entry.value === String(value));
    return option?.label ?? String(value);
  });
  return labels.length > 0 ? labels.join(", ") : "—";
}
