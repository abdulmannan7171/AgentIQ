import {
  pgTable,
  uuid,
  text,
  integer,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { agenciesTable } from "./agencies";
import { productsTable } from "./products";
import { posRegisterSessionsTable } from "./pos_register_sessions";

/**
 * pos_orders — the root aggregate for a single sale transaction.
 *
 * Status lifecycle:
 *   draft → pending_payment → paid
 *                           └→ void       (cancelled before payment settled)
 *                           └→ refunded   (payment returned after paid)
 *
 * Mutation rules (enforced in POSOrderService, not in DB):
 *   - Items and discounts can only be changed while status = 'draft'
 *   - Checkout transitions draft → pending_payment → paid atomically
 *   - Void is only allowed from draft or pending_payment
 *   - Refund is only allowed from paid
 *
 * All monetary values are stored in cents (integer) to prevent float precision loss.
 * Display layer divides by 100 and formats with locale currency.
 *
 * Monetary breakdown:
 *   subtotalCents       = sum of lineTotalCents across all order items
 *                         (each lineTotalCents already accounts for item-level discounts)
 *   orderDiscountCents  = order-level discount applied to subtotal
 *   taxCents            = sum of tax entries in taxBreakdown, applied to
 *                         (subtotalCents - orderDiscountCents)
 *   totalCents          = subtotalCents - orderDiscountCents + taxCents
 */
export const posOrdersTable = pgTable(
  "pos_orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    agencyId: integer("agency_id")
      .notNull()
      .references(() => agenciesTable.id, { onDelete: "cascade" }),

    /**
     * References the platform "POS" product row.
     * This ties the financial record to the platform product for access control
     * and reporting (e.g. only agencies with POS enabled can create orders).
     */
    posProductId: integer("pos_product_id")
      .notNull()
      .references(() => productsTable.id),

    /**
     * The register session this order was created under.
     * Nullable: allows orders outside a formal session (e.g. online or kiosk mode).
     * In standard cashier mode, business logic should require a session.
     */
    sessionId: uuid("session_id")
      .references(() => posRegisterSessionsTable.id),

    /**
     * CRM integration — links this sale to a contact in the CRM contacts table.
     * POS does NOT own customer lifecycle. It references CRM contacts by integer ID only.
     * No DB-level FK constraint here because contacts are scoped to accountId (not agencyId)
     * and the relationship is cross-boundary. The service layer resolves contact details
     * on demand from the CRM contacts table.
     */
    contactId: integer("contact_id"),

    status: text("status", {
      enum: ["draft", "pending_payment", "paid", "void", "refunded"],
    })
      .notNull()
      .default("draft"),

    /**
     * Sum of lineTotalCents for all order items.
     * Includes item-level discounts; excludes order-level discounts and tax.
     */
    subtotalCents: integer("subtotal_cents").notNull().default(0),

    /**
     * Total order-level discount in cents.
     * Applied to subtotalCents before tax is calculated.
     */
    orderDiscountCents: integer("order_discount_cents").notNull().default(0),

    /**
     * Total tax in cents. Sum of all amountCents entries in taxBreakdown.
     * Applied to the taxable amount: (subtotalCents - orderDiscountCents).
     */
    taxCents: integer("tax_cents").notNull().default(0),

    /**
     * Final charged amount in cents.
     * totalCents = subtotalCents - orderDiscountCents + taxCents
     */
    totalCents: integer("total_cents").notNull().default(0),

    /**
     * Order-level discount definitions. Applied to subtotal after item discounts.
     * Each entry: { type: "percentage" | "fixed", value: number, label: string }
     *   - percentage: discount = floor(subtotal * value / 100), value is 0-100
     *   - fixed:      discount = min(value, subtotal), value is cents
     * Multiple discounts are applied sequentially (each on the remaining balance).
     */
    orderDiscounts: jsonb("order_discounts")
      .$type<
        Array<{ type: "percentage" | "fixed"; value: number; label: string }>
      >()
      .notNull()
      .default([]),

    /**
     * Tax line breakdown for receipt display and tax reporting.
     * Each entry: { label: string, ratePercent: number, amountCents: number }
     * ratePercent is informational; amountCents is the authoritative stored figure.
     * Tax base = subtotalCents - orderDiscountCents
     * amountCents = floor(taxBase * ratePercent / 100) for each entry.
     */
    taxBreakdown: jsonb("tax_breakdown")
      .$type<
        Array<{ label: string; ratePercent: number; amountCents: number }>
      >()
      .notNull()
      .default([]),

    notes: text("notes"),

    /**
     * Extensible metadata bucket.
     * Common fields: { receiptNumber: string, terminalId: string, operatorId: number,
     *                  voidReason: string, refundReason: string }
     */
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),

    /**
     * Soft delete — void/refunded orders are never hard-deleted.
     * They are preserved for audit trail and financial reconciliation.
     * Filter with `IS NULL` in active-order queries.
     */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("pos_orders_agency_id_idx").on(t.agencyId),
    index("pos_orders_agency_status_idx").on(t.agencyId, t.status),
    // CRM customer lookup: "all orders for contact X at agency Y"
    index("pos_orders_contact_id_idx").on(t.agencyId, t.contactId),
    index("pos_orders_session_id_idx").on(t.sessionId),
    index("pos_orders_created_at_idx").on(t.agencyId, t.createdAt),
  ],
);

export type POSOrder = typeof posOrdersTable.$inferSelect;
export type InsertPOSOrder = typeof posOrdersTable.$inferInsert;
