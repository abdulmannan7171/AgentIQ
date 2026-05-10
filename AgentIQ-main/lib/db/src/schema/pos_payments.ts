import {
  pgTable,
  uuid,
  text,
  integer,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { posOrdersTable } from "./pos_orders";
import { agenciesTable } from "./agencies";

/**
 * pos_payments — individual payment records against a POS order.
 *
 * Decoupling principle:
 *   Payment is intentionally separated from order creation. An order is created (draft),
 *   then one or more payments are recorded against it at checkout time. This supports:
 *   - Split payment (cash + card for one order)
 *   - Partial payment tracking (pay deposit now, remainder later — future)
 *   - Clean refund records without mutating the original payment row
 *
 * An order is considered fully paid when:
 *   sum(amountCents WHERE status='completed') >= order.totalCents
 *
 * For refunds: a new payment row is created with method=original and status='refunded'
 * (negative amountCents is also acceptable for partial refunds). The order status
 * transitions to 'refunded'. Original payment rows are never mutated for audit integrity.
 *
 * Status lifecycle:
 *   pending → completed  (payment processed successfully)
 *           → failed     (payment declined / gateway error)
 *   completed → refunded (money returned to customer)
 */
export const posPaymentsTable = pgTable(
  "pos_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    orderId: uuid("order_id")
      .notNull()
      .references(() => posOrdersTable.id, { onDelete: "cascade" }),

    agencyId: integer("agency_id")
      .notNull()
      .references(() => agenciesTable.id, { onDelete: "cascade" }),

    method: text("method", {
      enum: ["cash", "card", "bank_transfer", "mixed"],
    }).notNull(),

    status: text("status", {
      enum: ["pending", "completed", "failed", "refunded"],
    })
      .notNull()
      .default("pending"),

    /** Amount tendered in cents — positive for sales, negative for refunds */
    amountCents: integer("amount_cents").notNull(),

    /**
     * External payment gateway reference.
     * cash:          receipt or drawer reference number
     * card:          terminal transaction ID, Stripe charge ID, etc.
     * bank_transfer: bank reference / wire confirmation
     */
    reference: text("reference"),

    /**
     * Method-specific detail bucket.
     * cash:          { cashTenderedCents: number, changeCents: number }
     * card:          { last4: string, brand: string, terminalId: string, authCode: string }
     * bank_transfer: { bankRef: string, accountSuffix: string }
     * refund:        { originalPaymentId: string, refundReason: string }
     */
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),

    /** Timestamp when the payment gateway confirmed success/failure */
    processedAt: timestamp("processed_at", { withTimezone: true }),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("pos_payments_order_id_idx").on(t.orderId),
    index("pos_payments_agency_id_idx").on(t.agencyId),
    index("pos_payments_status_idx").on(t.agencyId, t.status),
    index("pos_payments_method_idx").on(t.agencyId, t.method),
  ],
);

export type POSPayment = typeof posPaymentsTable.$inferSelect;
export type InsertPOSPayment = typeof posPaymentsTable.$inferInsert;
