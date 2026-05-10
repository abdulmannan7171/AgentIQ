import { pgTable, serial, integer, text, jsonb, timestamp } from "drizzle-orm/pg-core";

export const forms = pgTable("forms", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  name: text("name").notNull().default("Untitled Form"),
  description: text("description").notNull().default(""),
  fields: jsonb("fields").notNull().default([]),
  style: jsonb("style").notNull().default({}),
  settings: jsonb("settings").notNull().default({}),
  status: text("status").notNull().default("draft"),
  submissions: integer("submissions").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
