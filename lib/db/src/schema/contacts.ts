import { pgTable, text, serial, timestamp, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const contactsTable = pgTable("contacts", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  // Core identity
  firstName: text("first_name"),
  lastName: text("last_name"),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  // Business
  businessName: text("business_name"),
  website: text("website"),
  // Location
  address: text("address"),
  city: text("city"),
  state: text("state"),
  country: text("country"),
  postalCode: text("postal_code"),
  timezone: text("timezone"),
  // Personal
  dateOfBirth: text("date_of_birth"),
  // Lead info
  score: text("score").notNull().default("cool"),
  source: text("source"),
  membershipStatus: text("membership_status"),
  // Free-form
  notes: text("notes"),
  // Tags
  tags: text("tags").array().notNull().default([]),
  // Custom field values stored as {fieldKey: value}
  customFieldValues: jsonb("custom_field_values").notNull().default({}),
  // Activity
  lastContact: timestamp("last_contact", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertContactSchema = createInsertSchema(contactsTable).omit({ id: true, createdAt: true, updatedAt: true, lastContact: true });
export type InsertContact = z.infer<typeof insertContactSchema>;
export type Contact = typeof contactsTable.$inferSelect;

// Smart Lists (saved filter views)
export const smartListsTable = pgTable("smart_lists", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  name: text("name").notNull(),
  filters: jsonb("filters").notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type SmartList = typeof smartListsTable.$inferSelect;
