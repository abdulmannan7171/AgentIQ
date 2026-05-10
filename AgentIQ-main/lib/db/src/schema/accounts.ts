import { pgTable, text, serial, timestamp, integer, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const accountsTable = pgTable("accounts", {
  id: serial("id").primaryKey(),
  agencyId: integer("agency_id"),
  name: text("name").notNull(),
  niche: text("niche").notNull(),
  subNiche: text("sub_niche"),
  agencyBrand: text("agency_brand").notNull(),
  status: text("status").notNull().default("active"),
  mrr: real("mrr").notNull().default(0),
  leadsThisMonth: integer("leads_this_month").notNull().default(0),
  aiHandledPercent: integer("ai_handled_percent").notNull().default(0),
  primaryColor: text("primary_color"),
  type: text("type").default("custom"),
  // Business profile fields
  email: text("email"),
  phone: text("phone"),
  website: text("website"),
  description: text("description"),
  address: text("address"),
  city: text("city"),
  state: text("state"),
  zip: text("zip"),
  country: text("country"),
  timezone: text("timezone"),
  currency: text("currency"),
  language: text("language"),
  facebook: text("facebook"),
  instagram: text("instagram"),
  twitter: text("twitter"),
  linkedin: text("linkedin"),
  youtube: text("youtube"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAccountSchema = createInsertSchema(accountsTable).omit({ id: true, createdAt: true });
export type InsertAccount = z.infer<typeof insertAccountSchema>;
export type Account = typeof accountsTable.$inferSelect;
