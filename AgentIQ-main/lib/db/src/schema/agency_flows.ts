import { pgTable, text, serial, boolean, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const agencyFlowsTable = pgTable("agency_flows", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
  category: text("category").notNull().default("outreach"),
  triggersThisMonth: integer("triggers_this_month").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAgencyFlowSchema = createInsertSchema(agencyFlowsTable).omit({ id: true, createdAt: true });
export type InsertAgencyFlow = z.infer<typeof insertAgencyFlowSchema>;
export type AgencyFlow = typeof agencyFlowsTable.$inferSelect;
