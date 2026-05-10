import { pgTable, text, serial, timestamp, integer, boolean } from "drizzle-orm/pg-core";

export const hashtagGroupsTable = pgTable("hashtag_groups", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  name: text("name").notNull(),
  hashtags: text("hashtags").array().notNull().default([]),
  color: text("color").default("#6366f1"),
  platforms: text("platforms").array().notNull().default([]),
  isDefault: boolean("is_default").notNull().default(false),
  usageCount: integer("usage_count").notNull().default(0),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
export type HashtagGroup = typeof hashtagGroupsTable.$inferSelect;
