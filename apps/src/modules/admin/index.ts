import { sql } from "drizzle-orm";
import { db, money, type Money } from "@/modules/shared";

export interface DashboardMetrics {
  readonly revenue30d: Money;
  readonly orders30d: number;
  readonly averageOrder: Money;
  readonly pendingOrders: number;
  readonly lowStockCount: number;
  readonly pendingReviews: number;
  readonly newSubmissions: number;
  readonly activeProducts: number;
}

export interface RevenuePoint {
  readonly day: string;
  readonly totalMinor: number;
}

const LOW_STOCK_THRESHOLD = 3;

export async function dashboardMetrics(): Promise<DashboardMetrics> {
  const rows = await db().execute<{
    revenue: string;
    orders: string;
    pending: string;
    low_stock: string;
    pending_reviews: string;
    new_submissions: string;
    active_products: string;
  }>(sql`
    SELECT
      (SELECT COALESCE(SUM(total_minor), 0)::text FROM "order"
        WHERE placed_at > now() - interval '30 days'
          AND status NOT IN ('cancelled', 'refunded')) AS revenue,
      (SELECT COUNT(*)::text FROM "order"
        WHERE placed_at > now() - interval '30 days') AS orders,
      (SELECT COUNT(*)::text FROM "order" WHERE status = 'pending') AS pending,
      (SELECT COUNT(*)::text FROM variant
        WHERE is_active AND stock_quantity <= ${LOW_STOCK_THRESHOLD}) AS low_stock,
      (SELECT COUNT(*)::text FROM review WHERE status = 'pending') AS pending_reviews,
      (SELECT COUNT(*)::text FROM form_submission WHERE status = 'new') AS new_submissions,
      (SELECT COUNT(*)::text FROM product WHERE status = 'active') AS active_products
  `);

  const row = rows[0];
  const revenue = Number(row?.revenue ?? 0);
  const orders = Number(row?.orders ?? 0);

  return {
    revenue30d: money(revenue, "USD"),
    orders30d: orders,
    averageOrder: money(orders > 0 ? Math.round(revenue / orders) : 0, "USD"),
    pendingOrders: Number(row?.pending ?? 0),
    lowStockCount: Number(row?.low_stock ?? 0),
    pendingReviews: Number(row?.pending_reviews ?? 0),
    newSubmissions: Number(row?.new_submissions ?? 0),
    activeProducts: Number(row?.active_products ?? 0)
  };
}

export async function revenueByDay(days = 14): Promise<RevenuePoint[]> {
  const rows = await db().execute<{ day: string; total: string }>(sql`
    SELECT to_char(series.day, 'YYYY-MM-DD') AS day,
           COALESCE(SUM(o.total_minor), 0)::text AS total
    FROM generate_series(
      date_trunc('day', now()) - (${days - 1} || ' days')::interval,
      date_trunc('day', now()),
      '1 day'
    ) AS series(day)
    LEFT JOIN "order" o
      ON date_trunc('day', o.placed_at) = series.day
     AND o.status NOT IN ('cancelled', 'refunded')
    GROUP BY series.day
    ORDER BY series.day
  `);
  return rows.map((row) => ({ day: row.day, totalMinor: Number(row.total) }));
}

export interface LowStockRow {
  readonly variantId: string;
  readonly sku: string;
  readonly productName: string;
  readonly slug: string;
  readonly stockQuantity: number;
}

export async function lowStock(locale: string): Promise<LowStockRow[]> {
  const rows = await db().execute<{
    variant_id: string;
    sku: string;
    product_name: string;
    slug: string;
    stock_quantity: number;
  }>(sql`
    SELECT v.id AS variant_id, v.sku, t.name AS product_name, t.slug, v.stock_quantity
    FROM variant v
    JOIN product p ON p.id = v.product_id
    JOIN product_translation t ON t.product_id = p.id AND t.locale = ${locale}
    WHERE v.is_active AND p.status = 'active' AND v.stock_quantity <= ${LOW_STOCK_THRESHOLD}
    ORDER BY v.stock_quantity, t.name
    LIMIT 20
  `);
  return rows.map((row) => ({
    variantId: row.variant_id,
    sku: row.sku,
    productName: row.product_name,
    slug: row.slug,
    stockQuantity: Number(row.stock_quantity)
  }));
}

export interface AdminProductRow {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly status: string;
  readonly brandName?: string;
  readonly categoryName: string;
  readonly variantCount: number;
  readonly stockTotal: number;
  readonly minPrice?: Money;
}

export async function adminProducts(locale: string, query?: string): Promise<AdminProductRow[]> {
  const rows = await db().execute<{
    id: string;
    name: string;
    slug: string;
    status: string;
    brand_name: string | null;
    category_name: string;
    variant_count: string;
    stock_total: string;
    min_price: string | null;
  }>(sql`
    SELECT p.id, t.name, t.slug, p.status, b.name AS brand_name, ct.name AS category_name,
           COUNT(v.id)::text AS variant_count,
           COALESCE(SUM(v.stock_quantity), 0)::text AS stock_total,
           MIN(vp.amount_minor)::text AS min_price
    FROM product p
    JOIN product_translation t ON t.product_id = p.id AND t.locale = ${locale}
    JOIN category_translation ct ON ct.category_id = p.primary_category_id AND ct.locale = ${locale}
    LEFT JOIN brand b ON b.id = p.brand_id
    LEFT JOIN variant v ON v.product_id = p.id
    LEFT JOIN variant_price vp ON vp.variant_id = v.id AND vp.currency = 'USD'
    WHERE ${query ? sql`t.name ILIKE ${`%${query}%`}` : sql`TRUE`}
    GROUP BY p.id, t.name, t.slug, p.status, b.name, ct.name
    ORDER BY t.name
    LIMIT 200
  `);

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    status: row.status,
    categoryName: row.category_name,
    variantCount: Number(row.variant_count),
    stockTotal: Number(row.stock_total),
    ...(row.brand_name ? { brandName: row.brand_name } : {}),
    ...(row.min_price ? { minPrice: money(Number(row.min_price), "USD") } : {})
  }));
}

export interface AdminCustomerRow {
  readonly id: string;
  readonly email: string;
  readonly name?: string;
  readonly hasAccount: boolean;
  readonly orderCount: number;
  readonly spend: Money;
  readonly tier: string;
}

export async function adminCustomers(query?: string): Promise<AdminCustomerRow[]> {
  const rows = await db().execute<{
    id: string;
    email: string;
    name: string | null;
    has_account: boolean;
    order_count: string;
    spend: string;
    loyalty_tier: string;
  }>(sql`
    SELECT c.id, c.email,
           NULLIF(TRIM(CONCAT(c.first_name, ' ', c.last_name)), '') AS name,
           (c.user_id IS NOT NULL) AS has_account,
           COUNT(o.id)::text AS order_count,
           COALESCE(SUM(o.total_minor) FILTER (
             WHERE o.status NOT IN ('cancelled', 'refunded')), 0)::text AS spend,
           c.loyalty_tier
    FROM customer c
    LEFT JOIN "order" o ON o.customer_id = c.id
    WHERE ${query ? sql`c.email ILIKE ${`%${query}%`}` : sql`TRUE`}
    GROUP BY c.id
    ORDER BY spend DESC, c.created_at DESC
    LIMIT 200
  `);

  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    hasAccount: row.has_account,
    orderCount: Number(row.order_count),
    spend: money(Number(row.spend), "USD"),
    tier: row.loyalty_tier,
    ...(row.name ? { name: row.name } : {})
  }));
}

export type {
  EditableProduct,
  EditableVariant,
  ProductContentUpdate,
  ProductImage,
  PromoCodeRow,
  ShippingMethodRow,
  VariantUpdate
} from "./catalog-editing";
export {
  adminPromoCodes,
  adminShippingMethods,
  editableProduct,
  productImages,
  saveProductContent,
  saveVariants,
  setPromoCodeActive,
  setShippingMethodActive
} from "./catalog-editing";
export type { AdminFormState } from "./actions";
export {
  saveProductAction,
  saveVariantsAction,
  togglePromoCodeAction,
  toggleShippingMethodAction
} from "./actions";

export type {
  AdminAttribute,
  AdminAttributeOption,
  AttributeInput,
  CategoryFilterConfig,
  CategoryFilterRow
} from "./domain/attributes";
export { ATTRIBUTE_TYPES, FILTER_WIDGETS } from "./domain/attributes";
export {
  addAttributeOption,
  adminAttributes,
  assignCategoryFilter,
  categoriesWithFilterCounts,
  categoryFilterConfig,
  createAttribute,
  deleteAttribute,
  deleteAttributeOption,
  removeCategoryFilter,
  saveCategoryFilters,
  updateAttribute
} from "./attribute-editing";
export {
  addOptionAction,
  assignCategoryFilterAction,
  createAttributeAction,
  deleteAttributeAction,
  deleteOptionAction,
  removeCategoryFilterAction,
  saveCategoryFiltersAction,
  updateAttributeAction
} from "./attribute-actions";

export type { AdminCustomerDetail, CustomerLedgerRow, CustomerOrderRow } from "./customer-detail";
export { adjustPoints, adminCustomerDetail, saveCustomerNote } from "./customer-detail";
export { adjustPointsAction, saveCustomerNoteAction } from "./customer-actions";

export type {
  AdminArticleDraft,
  AdminArticleRow,
  AdminFaqEntry,
  AdminPageDraft,
  AdminPageRow,
  ArticleInput,
  PageInput,
  PublishState
} from "./content-editing";
export {
  adminArticle,
  adminArticles,
  adminFaq,
  adminPage,
  adminPages,
  createArticle,
  createFaqEntry,
  createPage,
  deleteArticle,
  deleteFaqEntry,
  deletePage,
  faqGroupOptions,
  saveArticle,
  saveFaqEntry,
  savePage
} from "./content-editing";
export {
  createArticleAction,
  createFaqEntryAction,
  createPageAction,
  deleteArticleAction,
  deleteFaqEntryAction,
  deletePageAction,
  saveArticleAction,
  saveFaqEntryAction,
  savePageAction
} from "./content-actions";
