import {
  pgTable, text, serial, timestamp, integer, real, boolean,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// ─── Voice AI Agents ──────────────────────────────────────────────────────────

export const voiceAgentsTable = pgTable("voice_agents", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  name: text("name").notNull().default("Voice Assistant"),
  voiceId: text("voice_id").notNull().default("alloy"),
  language: text("language").notNull().default("en"),
  greetingScript: text("greeting_script").notNull().default("Hello, thank you for calling. How can I help you today?"),
  systemPrompt: text("system_prompt").notNull().default("You are a helpful customer service agent."),
  fallbackBehavior: text("fallback_behavior").notNull().default("transfer"), // transfer | voicemail | hangup
  fallbackNumber: text("fallback_number"),
  maxCallDuration: integer("max_call_duration").notNull().default(300),
  isActive: boolean("is_active").notNull().default(false),
  assignedPhoneNumbers: text("assigned_phone_numbers").array().notNull().default([]),
  provider: text("provider").notNull().default("openai"), // retell | synthflow | openai
  providerAgentId: text("provider_agent_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertVoiceAgentSchema = createInsertSchema(voiceAgentsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertVoiceAgent = z.infer<typeof insertVoiceAgentSchema>;
export type VoiceAgent = typeof voiceAgentsTable.$inferSelect;
