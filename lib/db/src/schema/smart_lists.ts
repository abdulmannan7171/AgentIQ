import {
  pgTable, text, serial, timestamp, integer, jsonb,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// ─── Smart Lists ──────────────────────────────────────────────────────────────
// Saved dynamic contact segments — filters evaluated live against contactsTable.

export const smartListsTable = pgTable("smart_lists", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  name: text("name").notNull(),
  filters: jsonb("filters").notNull().default([]),
  // [{ field, operator, value }]
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertSmartListSchema = createInsertSchema(smartListsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertSmartList = z.infer<typeof insertSmartListSchema>;
export type SmartList = typeof smartListsTable.$inferSelect;
