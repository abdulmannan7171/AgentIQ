import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const flowContactsTable = pgTable("flow_contacts", {
  id: serial("id").primaryKey(),
  flowId: integer("flow_id").notNull(),
  contactId: integer("contact_id").notNull(),
  status: text("status").notNull().default("pending"),
  enrolledAt: timestamp("enrolled_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertFlowContactSchema = createInsertSchema(flowContactsTable).omit({ id: true, enrolledAt: true });
export type InsertFlowContact = z.infer<typeof insertFlowContactSchema>;
export type FlowContact = typeof flowContactsTable.$inferSelect;
