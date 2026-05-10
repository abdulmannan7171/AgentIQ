import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const flowsTable = pgTable("flows", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  triggersThisMonth: integer("triggers_this_month").notNull().default(0),
  category: text("category").notNull(),
  nicheSpecific: boolean("niche_specific").notNull().default(false),
  lastWebhookPayload: jsonb("last_webhook_payload"),
  lastWebhookReceivedAt: timestamp("last_webhook_received_at"),
  webhookHistory: jsonb("webhook_history"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertFlowSchema = createInsertSchema(flowsTable).omit({ id: true });
export type InsertFlow = z.infer<typeof insertFlowSchema>;
export type Flow = typeof flowsTable.$inferSelect;
