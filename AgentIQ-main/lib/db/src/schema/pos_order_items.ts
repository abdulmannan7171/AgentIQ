import {
  pgTable,
  uuid,
  text,
  integer,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { posOrdersTable } from "./pos_orders";
import { posCatalogItemsTable } from "./pos_catalog_items";

/**
 * pos_order_items — individual line items within a POS order.
 *
 * Snapshot design pattern:
 *   All display fields (itemName, itemSku, unitPriceCents) are COPIED from the catalog
 *   item at order creation time. This means:
 *   - Renaming or deleting a catalog item never corrupts historical receipts
 *   - catalogItemId is nullable: becomes null via ON DELETE SET NULL if the item is
 *     purged, but snapshot fields remain intact
 *   - NEVER read itemName/price from the catalog for display — always use the snapshot
 *
 * Line total calculation:
 *   effectiveUnitPrice = unitPriceOverrideCents ?? unitPriceCents
 *   grossLine          = effectiveUnitPrice * quantity
 *   itemDiscountCents  = computed from itemDiscount descriptor (see below)
 *   lineTotalCents     = grossLine - itemDiscountCents
 */
export const posOrderItemsTable = pgTable(
  "pos_order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    orderId: uuid("order_id")
      .notNull()
      .references(() => posOrdersTable.id, { onDelete: "cascade" }),

    /**
     * Denormalized agencyId for direct queries (e.g. "all items sold by agency X").
     * Kept in sync with the parent order's agencyId at insert time.
     */
    agencyId: integer("agency_id").notNull(),

    /**
     * FK to the source catalog item. Nullable — set to NULL via ON DELETE SET NULL
     * if the catalog item is hard-deleted. Always use snapshot fields for display.
     */
    catalogItemId: uuid("catalog_item_id").references(() => posCatalogItemsTable.id, {
      onDelete: "set null",
    }),

    // ── SNAPSHOT FIELDS ── frozen at order creation, immutable afterwards ───────

    /** Catalog item name as it appeared at time of sale */
    itemName: text("item_name").notNull(),

    /** Catalog item SKU as it appeared at time of sale */
    itemSku: text("item_sku"),

    /**
     * Catalog list price in cents at time of sale.
     * This is the "rack rate" — may be overridden by unitPriceOverrideCents.
     */
    unitPriceCents: integer("unit_price_cents").notNull(),

    // ─────────────────────────────────────────────────────────────────────────────

    /**
     * Optional price override in cents.
     * Used when a cashier adjusts the price (negotiated sale, manual promo).
     * If set, this is the price used for line total calculation, not unitPriceCents.
     * Requires audit: should be captured in metadata.overrideReason.
     */
    unitPriceOverrideCents: integer("unit_price_override_cents"),

    /** Number of units sold — must be >= 1 */
    quantity: integer("quantity").notNull().default(1),

    /**
     * Total discount applied at this line item level, in cents.
     * Derived from itemDiscount descriptor at order creation; stored for fast totalling.
     */
    itemDiscountCents: integer("item_discount_cents").notNull().default(0),

    /**
     * Item-level discount descriptor (for receipt display and audit).
     * { type: "percentage" | "fixed", value: number, label: string }
     *   - percentage: itemDiscountCents = floor(grossLine * value / 100)
     *   - fixed:      itemDiscountCents = min(value, grossLine), value in cents
     */
    itemDiscount: jsonb("item_discount")
      .$type<{
        type: "percentage" | "fixed";
        value: number;
        label: string;
      } | null>()
      .default(null),

    /**
     * Authoritative line total in cents.
     * lineTotalCents = (effectiveUnitPrice * quantity) - itemDiscountCents
     * This value is summed into pos_orders.subtotalCents.
     */
    lineTotalCents: integer("line_total_cents").notNull(),

    /**
     * Extensible metadata.
     * Common fields: { overrideReason: string, modifiers: string[] }
     */
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("pos_order_items_order_id_idx").on(t.orderId),
    index("pos_order_items_agency_id_idx").on(t.agencyId),
    index("pos_order_items_catalog_item_id_idx").on(t.catalogItemId),
  ],
);

export type POSOrderItem = typeof posOrderItemsTable.$inferSelect;
export type InsertPOSOrderItem = typeof posOrderItemsTable.$inferInsert;
