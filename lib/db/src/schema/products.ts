import {
  pgTable,
  text,
  serial,
  integer,
  boolean,
  jsonb,
  timestamp,
  index,
  unique,
} from "drizzle-orm/pg-core";

/**
 * Structured module definition for a product.
 * Stored in `products.defaultModules` JSONB column.
 */
export interface ProductModuleDefinition {
  slug: string;
  name: string;
  description: string;
  icon: string;
  isDefault: boolean;
  requiredModules: string[];
}

/**
 * products — the platform product catalog.
 *
 * Each row is one launchable product (CRM, POS, …).
 * Products are created and managed by superadmins.
 * Agency access is controlled via agency_products.
 */
export const productsTable = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    /** URL-safe identifier, e.g. "crm", "pos" */
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    /** Lucide icon name shown on product tiles */
    icon: text("icon").notNull().default("box"),
    /** Hex color used for the product tile accent, e.g. "#6366f1" */
    color: text("color").notNull().default("#6366f1"),
    /** Grouping for the launcher: "core", "addon", "integration" */
    category: text("category").notNull().default("core"),
    /** Slugs of prerequisite products (e.g. POS may require CRM) */
    requiredProducts: jsonb("required_products").$type<string[]>().notNull().default([]),
    /** Structured module definitions — replaces flat `modules` for new features */
    defaultModules: jsonb("default_modules").$type<ProductModuleDefinition[]>().notNull().default([]),
    /** Legacy: flat list of module slugs (derived from defaultModules for backwards compat) */
    modules: jsonb("modules").$type<string[]>().notNull().default([]),
    /** False = product exists but cannot be assigned to any agency */
    isActive: boolean("is_active").notNull().default(true),
    /** Lower numbers appear first on the product selector dashboard */
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("products_slug_idx").on(t.slug)],
);

export type Product = typeof productsTable.$inferSelect;
export type InsertProduct = typeof productsTable.$inferInsert;
