import {
  pgTable,
  serial,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
  unique,
} from "drizzle-orm/pg-core";
import { agenciesTable } from "./agencies";
import { productsTable } from "./products";

/**
 * agency_products — which products each agency has access to.
 *
 * Superadmins assign products to agencies via the Admin Portal.
 * The user-facing GET /api/products endpoint resolves available
 * products by joining this table with the user's agency memberships.
 */
export const agencyProductsTable = pgTable(
  "agency_products",
  {
    id: serial("id").primaryKey(),
    agencyId: integer("agency_id")
      .notNull()
      .references(() => agenciesTable.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => productsTable.id, { onDelete: "cascade" }),
    /** Can toggle off without removing the assignment */
    isEnabled: boolean("is_enabled").notNull().default(true),
    /** Per-product feature restrictions (e.g. { maxFlows: 10, disabledModules: ["social-planner"] }) */
    featureRestrictions: jsonb("feature_restrictions").notNull().default({}),
    /** Product-level config that the agency admin can set */
    config: jsonb("config").notNull().default({}),
    /** Optional expiry date for time-limited product access */
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("agency_products_unique").on(t.agencyId, t.productId),
    index("agency_products_agency_id_idx").on(t.agencyId),
    index("agency_products_product_id_idx").on(t.productId),
  ],
);

export type AgencyProduct = typeof agencyProductsTable.$inferSelect;
export type InsertAgencyProduct = typeof agencyProductsTable.$inferInsert;
