import { pgTable, text, serial, timestamp, integer, boolean, jsonb } from "drizzle-orm/pg-core";

export const socialConnectionsTable = pgTable("social_connections", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  platform: text("platform").notNull(),
  accountName: text("account_name"),
  pageName: text("page_name"),
  pageId: text("page_id"),
  isConnected: boolean("is_connected").notNull().default(false),
  connectedAt: timestamp("connected_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export type SocialConnection = typeof socialConnectionsTable.$inferSelect;

export const socialPostsTable = pgTable("social_posts", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  content: text("content").notNull(),
  platforms: text("platforms").array().notNull().default([]),
  mediaUrls: text("media_urls").array().notNull().default([]),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  status: text("status").notNull().default("draft"),
  postType: text("post_type").notNull().default("standard"),
  recurrence: jsonb("recurrence"),
  rssUrl: text("rss_url"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export type SocialPost = typeof socialPostsTable.$inferSelect;
