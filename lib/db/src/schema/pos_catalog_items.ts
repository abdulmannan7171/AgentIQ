import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { agenciesTable } from "./agencies";

/**
 * pos_catalog_items — the agency-managed catalog of items available for sale at the POS.
 *
 * IMPORTANT naming distinction:
 *   - `products` table = platform-level apps (CRM, POS, …) managed by superadmins
 *   - `pos_catalog_items` = sellable goods/services that an agency's POS sells to customers
 *
 * Each agency maintains its own item catalog. Items are never shared across agencies.
 * Soft-deleted items are preserved so historical order snapshots remain coherent.
 */
export const posCatalogItemsTable = pgTable(
  "pos_catalog_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    agencyId: integer("agency_id")
      .notNull()
      .references(() => agenciesTable.id, { onDelete: "cascade" }),

    name: text("name").notNull(),

    /** Optional external SKU / barcode identifier */
    sku: text("sku"),

    description: text("description").notNull().default(""),

    /**
     * Unit price in cents — always store money as integers to avoid float precision loss.
     * e.g. $9.99 → 999
     */
    priceCents: integer("price_cents").notNull().default(0),

    /** Optional image URL for POS display */
    imageUrl: text("image_url"),

    /** Grouping label: "Food", "Beverage", "Service", etc. */
    category: text("category"),

    isActive: boolean("is_active").notNull().default(true),

    /**
     * Soft-delete timestamp. Deleted items remain in DB so that historical
     * pos_order_items (which snapshot name+price) still resolve correctly.
     * Filter with `IS NULL` in all active-item queries.
     */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),

    /**
     * Extensible metadata bucket.
     * Common fields: { taxable: boolean, taxRatePercent: number, barcode: string,
     *                  unit: "each"|"kg"|"oz", trackInventory: boolean }
     * Not indexed — use explicit columns if querying by any key becomes necessary.
     */
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("pos_catalog_items_agency_id_idx").on(t.agencyId),
    // Compound index: SKU lookups are always agency-scoped
    index("pos_catalog_items_agency_sku_idx").on(t.agencyId, t.sku),
    index("pos_catalog_items_category_idx").on(t.agencyId, t.category),
  ],
);

export type POSCatalogItem = typeof posCatalogItemsTable.$inferSelect;
export type InsertPOSCatalogItem = typeof posCatalogItemsTable.$inferInsert;
