import {
  pgTable,
  text,
  serial,
  integer,
  boolean,
  jsonb,
  index,
  unique,
} from "drizzle-orm/pg-core";
import { agencyProductsTable } from "./agency_products";

/**
 * agency_product_modules — per-agency module enablement within a product.
 *
 * When a product is assigned to an agency, each module can be individually
 * enabled or disabled. Modules with isDefault=true in products.defaultModules
 * are auto-created on assignment.
 */
export const agencyProductModulesTable = pgTable(
  "agency_product_modules",
  {
    id: serial("id").primaryKey(),
    agencyProductId: integer("agency_product_id")
      .notNull()
      .references(() => agencyProductsTable.id, { onDelete: "cascade" }),
    /** Module slug matching a ProductModuleDefinition.slug */
    moduleSlug: text("module_slug").notNull(),
    /** Toggle module on/off for this agency without removing the row */
    isEnabled: boolean("is_enabled").notNull().default(true),
    /** Module-specific configuration for this agency */
    config: jsonb("config").notNull().default({}),
  },
  (t) => [
    unique("agency_product_modules_unique").on(t.agencyProductId, t.moduleSlug),
    index("agency_product_modules_ap_idx").on(t.agencyProductId),
  ],
);

export type AgencyProductModule = typeof agencyProductModulesTable.$inferSelect;
export type InsertAgencyProductModule = typeof agencyProductModulesTable.$inferInsert;
