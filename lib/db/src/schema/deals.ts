import { pgTable, text, serial, timestamp, integer, real, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const dealsTable = pgTable("deals", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  pipelineId: integer("pipeline_id"),
  contactId: integer("contact_id"),
  contactName: text("contact_name").notNull(),
  title: text("title").notNull(),
  stage: text("stage").notNull(),
  status: text("status").notNull().default("open"),
  value: real("value").notNull().default(0),
  source: text("source"),
  assignedTo: text("assigned_to"),
  lostReason: text("lost_reason"),
  notes: text("notes"),
  tags: text("tags").array().notNull().default([]),
  daysInStage: integer("days_in_stage").notNull().default(0),
  serviceType: text("service_type"),
  stageEnteredAt: timestamp("stage_entered_at", { withTimezone: true }),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertDealSchema = createInsertSchema(dealsTable).omit({ id: true, createdAt: true });
export type InsertDeal = z.infer<typeof insertDealSchema>;
export type Deal = typeof dealsTable.$inferSelect;
