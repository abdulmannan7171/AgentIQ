import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const reviewsTable = pgTable("reviews", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  contactName: text("contact_name").notNull(),
  rating: integer("rating").notNull(),
  reviewText: text("review_text").notNull(),
  source: text("source").notNull(),
  isAiResponded: boolean("is_ai_responded").notNull().default(false),
  aiResponse: text("ai_response"),
  date: text("date").notNull(),
  serviceType: text("service_type"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertReviewSchema = createInsertSchema(reviewsTable).omit({ id: true, createdAt: true });
export type InsertReview = z.infer<typeof insertReviewSchema>;
export type Review = typeof reviewsTable.$inferSelect;
