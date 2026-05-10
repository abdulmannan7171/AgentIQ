import {
  pgTable, text, serial, timestamp, integer, real, boolean, jsonb,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// ─── Conversation AI Bots ─────────────────────────────────────────────────────

export const conversationBotsTable = pgTable("conversation_bots", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  name: text("name").notNull().default("AI Assistant"),
  mode: text("mode").notNull().default("suggestive"), // suggestive | autopilot
  channels: text("channels").array().notNull().default([]),
  systemPrompt: text("system_prompt").notNull().default("You are a helpful customer service assistant. Answer questions professionally and helpfully."),
  knowledgeBase: jsonb("knowledge_base").notNull().default([]),
  responseDelay: integer("response_delay").notNull().default(0),
  maxTokens: integer("max_tokens").notNull().default(500),
  temperature: real("temperature").notNull().default(0.7),
  handoffTriggers: text("handoff_triggers").array().notNull().default([]),
  collectInfo: jsonb("collect_info").notNull().default([]),
  bookAppointments: boolean("book_appointments").notNull().default(false),
  isActive: boolean("is_active").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertConversationBotSchema = createInsertSchema(conversationBotsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertConversationBot = z.infer<typeof insertConversationBotSchema>;
export type ConversationBot = typeof conversationBotsTable.$inferSelect;
