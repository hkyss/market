export type {
  AttributeDefinitionView,
  AttributeOptionView,
  AttributeType,
  FilterWidget
} from "./domain/attribute";
export { displayAttributeValue, normalizeAttributeValue } from "./domain/attribute";
export type { Availability } from "./domain/availability";
export { availabilityOf, isPurchasable } from "./domain/availability";
export type { AttributeSelection, FilterSelection, SortKey } from "./domain/filter";
export {
  EMPTY_SELECTION,
  isFiltered,
  MAX_QUERY_LENGTH,
  MIN_QUERY_LENGTH,
  parseFilterSelection,
  SORT_KEYS,
  SUGGESTION_LIMIT,
  toSearchParams,
  toggleAttributeValue,
  toggleBrand
} from "./domain/filter";
export type {
  BreadcrumbNode,
  ComparisonRow,
  Facet,
  FacetValue,
  ProductCard,
  ProductDetail,
  ProductImage,
  SearchSuggestions,
  SpecificationView,
  VariantView
} from "./domain/product";
export {
  comparisonMatrix,
  facetsFor,
  findProductBySlug,
  listProducts,
  boughtTogether,
  productCardsByIds,
  similarProducts,
  searchSuggestions
} from "./infrastructure/product-repository";
export type { CategoryNode, FilterLandingPageView } from "./infrastructure/taxonomy-repository";
export {
  attributeDefinitions,
  findCategoryBySlug,
  findLandingPage,
  landingPagesFor,
  listBrands,
  navigationTree,
  rootCategories,
  trailTo
} from "./infrastructure/taxonomy-repository";
