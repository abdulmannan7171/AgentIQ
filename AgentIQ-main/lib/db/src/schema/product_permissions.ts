import {
  pgTable,
  text,
  serial,
  integer,
  boolean,
  timestamp,
  index,
  unique,
} from "drizzle-orm/pg-core";
import { productsTable } from "./products";

/**
 * product_permissions — permission declarations scoped to a product.
 *
 * Each product defines which permissions it offers (e.g. "crm:contacts:read").
 * These permissions can then be granted/denied per user via user_product_permissions.
 */
export const productPermissionsTable = pgTable(
  "product_permissions",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => productsTable.id, { onDelete: "cascade" }),
    /** Namespaced key, e.g. "crm:contacts:read", "pos:inventory:write" */
    permissionKey: text("permission_key").notNull(),
    /** Human-readable name, e.g. "Read Contacts" */
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    /** UI grouping category, e.g. "contacts", "inventory", "general" */
    category: text("category").notNull().default("general"),
    /** If true, this permission is granted by default when the product is assigned */
    isDefault: boolean("is_default").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("product_permissions_unique").on(t.productId, t.permissionKey),
    index("product_permissions_product_id_idx").on(t.productId),
  ],
);

export type ProductPermission = typeof productPermissionsTable.$inferSelect;
export type InsertProductPermission = typeof productPermissionsTable.$inferInsert;
