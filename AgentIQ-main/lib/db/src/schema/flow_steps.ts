import { pgTable, text, serial, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const flowStepsTable = pgTable("flow_steps", {
  id: serial("id").primaryKey(),
  flowId: integer("flow_id").notNull(),
  stepOrder: integer("step_order").notNull().default(0),
  type: text("type").notNull(),
  configJson: text("config_json").notNull().default("{}"),
});

export const insertFlowStepSchema = createInsertSchema(flowStepsTable).omit({ id: true });
export type InsertFlowStep = z.infer<typeof insertFlowStepSchema>;
export type FlowStep = typeof flowStepsTable.$inferSelect;
