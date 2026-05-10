import { pgTable, text, serial, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const inboxMessagesTable = pgTable("inbox_messages", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  contactName: text("contact_name").notNull(),
  channel: text("channel").notNull(),
  preview: text("preview").notNull(),
  isUnread: boolean("is_unread").notNull().default(true),
  isAiHandled: boolean("is_ai_handled").notNull().default(false),
  avatarInitials: text("avatar_initials").notNull(),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
});

export const insertInboxMessageSchema = createInsertSchema(inboxMessagesTable).omit({ id: true });
export type InsertInboxMessage = z.infer<typeof insertInboxMessageSchema>;
export type InboxMessage = typeof inboxMessagesTable.$inferSelect;
