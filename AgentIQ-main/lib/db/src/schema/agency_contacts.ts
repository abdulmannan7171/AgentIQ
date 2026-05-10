import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const agencyContactsTable = pgTable("agency_contacts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  company: text("company"),
  phone: text("phone"),
  email: text("email"),
  status: text("status").notNull().default("prospect"),
  source: text("source"),
  notes: text("notes"),
  tags: text("tags").array().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAgencyContactSchema = createInsertSchema(agencyContactsTable).omit({ id: true, createdAt: true });
export type InsertAgencyContact = z.infer<typeof insertAgencyContactSchema>;
export type AgencyContact = typeof agencyContactsTable.$inferSelect;
