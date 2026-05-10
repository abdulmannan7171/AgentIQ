import {
  pgTable, text, serial, timestamp, integer, real, boolean, jsonb,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// ─── Products Catalog ─────────────────────────────────────────────────────────

export const accountProductsTable = pgTable("account_products", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  type: text("type").notNull().default("one_time"), // one_time | subscription | free
  price: real("price").notNull().default(0),
  currency: text("currency").notNull().default("USD"),
  billingInterval: text("billing_interval"),  // monthly | yearly | weekly
  stripePriceId: text("stripe_price_id"),
  stripeProductId: text("stripe_product_id"),
  taxEnabled: boolean("tax_enabled").notNull().default(false),
  taxRate: real("tax_rate").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  imageUrl: text("image_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertProductSchema = createInsertSchema(accountProductsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type AccountProduct = typeof accountProductsTable.$inferSelect;

// ─── Invoices ─────────────────────────────────────────────────────────────────

export const invoicesTable = pgTable("invoices", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  invoiceNumber: text("invoice_number").notNull(),
  contactId: integer("contact_id"),
  contactName: text("contact_name").notNull(),
  contactEmail: text("contact_email"),
  lineItems: jsonb("line_items").notNull().default([]),
  subtotal: real("subtotal").notNull().default(0),
  taxAmount: real("tax_amount").notNull().default(0),
  discountAmount: real("discount_amount").notNull().default(0),
  total: real("total").notNull().default(0),
  currency: text("currency").notNull().default("USD"),
  status: text("status").notNull().default("draft"), // draft | sent | paid | overdue | void
  dueDate: text("due_date"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  notes: text("notes"),
  stripeInvoiceId: text("stripe_invoice_id"),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  paymentLink: text("payment_link"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertInvoiceSchema = createInsertSchema(invoicesTable).omit({ id: true, createdAt: true, updatedAt: true, paidAt: true, sentAt: true });
export type InsertInvoice = z.infer<typeof insertInvoiceSchema>;
export type Invoice = typeof invoicesTable.$inferSelect;

// ─── Subscriptions ────────────────────────────────────────────────────────────

export const subscriptionsTable = pgTable("account_subscriptions", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  contactId: integer("contact_id"),
  contactName: text("contact_name").notNull(),
  contactEmail: text("contact_email"),
  productId: integer("product_id"),
  productName: text("product_name").notNull(),
  amount: real("amount").notNull().default(0),
  currency: text("currency").notNull().default("USD"),
  interval: text("interval").notNull().default("monthly"),
  status: text("status").notNull().default("active"), // active | paused | cancelled | past_due
  stripeSubscriptionId: text("stripe_subscription_id"),
  stripeCustomerId: text("stripe_customer_id"),
  currentPeriodStart: timestamp("current_period_start", { withTimezone: true }),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  pausedAt: timestamp("paused_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertSubscriptionSchema = createInsertSchema(subscriptionsTable).omit({ id: true, createdAt: true, updatedAt: true, cancelledAt: true, pausedAt: true });
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type Subscription = typeof subscriptionsTable.$inferSelect;
