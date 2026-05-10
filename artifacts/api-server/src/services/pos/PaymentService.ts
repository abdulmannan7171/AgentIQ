/**
 * PaymentService — domain use-cases for POS payment management.
 *
 * Intentionally thin: payment creation is mainly orchestrated by POSOrderService
 * during checkout. This service handles standalone payment queries and the
 * infrastructure for future payment gateway integration hooks.
 *
 * Design notes:
 *   - Payments are immutable once created. A refund creates a NEW payment row
 *     with a negative amountCents rather than mutating the original.
 *   - Gateway integration (Stripe, Square, etc.) belongs in this service as
 *     a future extension — add a `processWithGateway()` method that calls the
 *     external API and then persists the result here.
 */

import { db } from "@workspace/db";
import { posPaymentsTable, posOrdersTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { POSError } from "./POSOrderService.js";

export type PaymentMethod = "cash" | "card" | "bank_transfer" | "mixed";
export type PaymentStatus = "pending" | "completed" | "failed" | "refunded";

export interface CreatePaymentInput {
  orderId: string;
  agencyId: number;
  method: PaymentMethod;
  amountCents: number;
  reference?: string;
  metadata?: Record<string, unknown>;
}

export class PaymentService {
  /**
   * List all payments for a given order, newest first.
   * Scoped to agencyId to prevent cross-agency data leakage.
   */
  async listByOrder(agencyId: number, orderId: string) {
    // Verify the order belongs to this agency before returning payments
    const [order] = await db
      .select({ id: posOrdersTable.id })
      .from(posOrdersTable)
      .where(
        and(
          eq(posOrdersTable.id, orderId),
          eq(posOrdersTable.agencyId, agencyId),
        ),
      );

    if (!order) throw new POSError("ORDER_NOT_FOUND", "Order not found");

    return db
      .select()
      .from(posPaymentsTable)
      .where(eq(posPaymentsTable.orderId, orderId))
      .orderBy(desc(posPaymentsTable.createdAt));
  }

  /**
   * Fetch a single payment by ID, agency-scoped.
   */
  async getById(agencyId: number, paymentId: string) {
    const [payment] = await db
      .select()
      .from(posPaymentsTable)
      .where(
        and(
          eq(posPaymentsTable.id, paymentId),
          eq(posPaymentsTable.agencyId, agencyId),
        ),
      );

    return payment ?? null;
  }

  /**
   * Mark a pending payment as failed.
   * Used when a gateway callback reports a declined transaction.
   */
  async markFailed(
    agencyId: number,
    paymentId: string,
    reason?: string,
  ) {
    const payment = await this.getById(agencyId, paymentId);
    if (!payment) throw new POSError("PAYMENT_NOT_FOUND", "Payment not found");
    if (payment.status !== "pending") {
      throw new POSError(
        "PAYMENT_NOT_PENDING",
        `Cannot mark a '${payment.status}' payment as failed`,
      );
    }

    const [updated] = await db
      .update(posPaymentsTable)
      .set({
        status: "failed",
        metadata: { ...(payment.metadata as Record<string, unknown>), failureReason: reason },
        updatedAt: new Date(),
      })
      .where(eq(posPaymentsTable.id, paymentId))
      .returning();

    return updated;
  }

  /**
   * Confirm a pending payment as completed.
   * Used when a gateway webhook confirms the transaction succeeded.
   *
   * NOTE: For the synchronous cash/card flow at the register, payments are
   * created directly as 'completed' via POSOrderService.checkout().
   * This method serves async gateway confirmation flows.
   */
  async confirmCompleted(
    agencyId: number,
    paymentId: string,
    options: { reference?: string; metadata?: Record<string, unknown> } = {},
  ) {
    const payment = await this.getById(agencyId, paymentId);
    if (!payment) throw new POSError("PAYMENT_NOT_FOUND", "Payment not found");
    if (payment.status !== "pending") {
      throw new POSError(
        "PAYMENT_NOT_PENDING",
        `Cannot confirm a '${payment.status}' payment`,
      );
    }

    const [updated] = await db
      .update(posPaymentsTable)
      .set({
        status: "completed",
        reference: options.reference ?? payment.reference,
        metadata: {
          ...(payment.metadata as Record<string, unknown>),
          ...(options.metadata ?? {}),
        },
        processedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(posPaymentsTable.id, paymentId))
      .returning();

    return updated;
  }
}

export const paymentService = new PaymentService();
