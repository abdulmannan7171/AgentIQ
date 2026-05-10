import {
  pgTable,
  serial,
  integer,
  jsonb,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { agencyProductsTable } from "./agency_products";

/**
 * agency_product_settings — per-agency, per-product configuration.
 *
 * Stores product-level settings that the agency admin can customise
 * (e.g. CRM default pipeline, POS tax rate, branding overrides).
 * One row per agency-product assignment.
 */
export const agencyProductSettingsTable = pgTable(
  "agency_product_settings",
  {
    id: serial("id").primaryKey(),
    agencyProductId: integer("agency_product_id")
      .notNull()
      .references(() => agencyProductsTable.id, { onDelete: "cascade" }),
    /** Free-form JSON settings — shape defined by the product's settingsSchema */
    settings: jsonb("settings").notNull().default({}),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("agency_product_settings_unique").on(t.agencyProductId),
  ],
);

export type AgencyProductSettings = typeof agencyProductSettingsTable.$inferSelect;
export type InsertAgencyProductSettings = typeof agencyProductSettingsTable.$inferInsert;
