import { pgTable, text, serial, timestamp, integer, boolean, jsonb } from "drizzle-orm/pg-core";

export const conversationsTable = pgTable("conversations", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  contactId: integer("contact_id"),
  contactName: text("contact_name").notNull().default("Unknown"),
  contactEmail: text("contact_email"),
  contactPhone: text("contact_phone"),
  channel: text("channel").notNull().default("sms"),
  status: text("status").notNull().default("open"),
  isRead: boolean("is_read").notNull().default(false),
  isStarred: boolean("is_starred").notNull().default(false),
  subject: text("subject"),
  tags: text("tags").array().notNull().default([]),
  assignedTo: text("assigned_to"),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }).notNull().defaultNow(),
  lastMessagePreview: text("last_message_preview").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const conversationMessagesTable = pgTable("conversation_messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull(),
  direction: text("direction").notNull().default("outbound"),
  channel: text("channel").notNull().default("sms"),
  content: text("content").notNull(),
  subject: text("subject"),
  status: text("status").notNull().default("sent"),
  isInternal: boolean("is_internal").notNull().default(false),
  senderName: text("sender_name").notNull().default("Agent"),
  metadata: jsonb("metadata").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Conversation = typeof conversationsTable.$inferSelect;
export type ConversationMessage = typeof conversationMessagesTable.$inferSelect;
