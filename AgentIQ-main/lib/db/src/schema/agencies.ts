import { pgTable, text, serial, integer, timestamp, jsonb } from "drizzle-orm/pg-core";

export const agenciesTable = pgTable("agencies", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  ownerName: text("owner_name").notNull(),
  ownerEmail: text("owner_email").notNull(),
  plan: text("plan").notNull().default("starter"),
  status: text("status").notNull().default("active"),
  logoUrl: text("logo_url"),
  brandColor: text("brand_color"),
  customDomain: text("custom_domain"),
  businessName: text("business_name"),

  // Access limits (null = unlimited)
  maxAccounts: integer("max_accounts"),
  maxMembers: integer("max_members"),
  maxAccountMembers: integer("max_account_members"),

  // Subscription
  subscriptionTier: text("subscription_tier").notNull().default("free"),
  subscriptionStatus: text("subscription_status").notNull().default("active"),
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),

  // Security fencing
  securityConfig: jsonb("security_config").notNull().default({}),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Agency = typeof agenciesTable.$inferSelect;
export type InsertAgency = typeof agenciesTable.$inferInsert;
