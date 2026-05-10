import { pgTable, text, serial, integer, timestamp, boolean, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const accountIntegrationsTable = pgTable("account_integrations", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  provider: text("provider").notNull(),
  configJson: text("config_json").notNull().default("{}"),
  isActive: boolean("is_active").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, table => ({
  providerAccountIdx: uniqueIndex("account_integrations_provider_account_idx").on(table.provider, table.accountId),
}));

export const insertAccountIntegrationSchema = createInsertSchema(accountIntegrationsTable).omit({ id: true });
export type InsertAccountIntegration = z.infer<typeof insertAccountIntegrationSchema>;
export type AccountIntegration = typeof accountIntegrationsTable.$inferSelect;
