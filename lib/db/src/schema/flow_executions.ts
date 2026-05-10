import { pgTable, text, serial, integer, timestamp, jsonb } from "drizzle-orm/pg-core";

export const flowExecutionsTable = pgTable("flow_executions", {
  id: serial("id").primaryKey(),
  flowId: integer("flow_id").notNull(),
  contactId: integer("contact_id").notNull(),
  resumeStepIndex: integer("resume_step_index").notNull(),
  resumeAt: timestamp("resume_at").notNull(),
  status: text("status").notNull().default("pending"),
  completedResults: jsonb("completed_results").notNull().default([]),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type FlowExecution = typeof flowExecutionsTable.$inferSelect;
