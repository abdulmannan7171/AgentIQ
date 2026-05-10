import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const pulseEventsTable = pgTable("pulse_events", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  accountName: text("account_name").notNull(),
  niche: text("niche").notNull(),
  type: text("type").notNull(),
  description: text("description").notNull(),
  outcome: text("outcome"),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
});

export const insertPulseEventSchema = createInsertSchema(pulseEventsTable).omit({ id: true });
export type InsertPulseEvent = z.infer<typeof insertPulseEventSchema>;
export type PulseEvent = typeof pulseEventsTable.$inferSelect;
