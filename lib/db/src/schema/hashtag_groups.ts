import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";

export const hashtagGroupsTable = pgTable("hashtag_groups", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  name: text("name").notNull(),
  hashtags: text("hashtags").array().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
export type HashtagGroup = typeof hashtagGroupsTable.$inferSelect;
