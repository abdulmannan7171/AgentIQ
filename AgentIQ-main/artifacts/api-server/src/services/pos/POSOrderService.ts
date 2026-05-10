/**
 * POSOrderService — domain use-cases for POS order management.
 *
 * Responsibilities:
 *   - Create orders with items (draft state)
 *   - Update draft orders (add/replace items, change discounts)
 *   - Compute all monetary totals (subtotal, discounts, tax, total)
 *   - Enforce the order status state machine
 *   - Snapshot catalog item data at order creation time
 *   - Orchestrate checkout (delegates payment creation to PaymentService)
 *
 * What this service does NOT do:
 *   - HTTP request parsing or response formatting (that is the route layer)
 *   - Direct payment processing (delegated to PaymentService)
 *   - CRM customer lifecycle management (contactId is a read-only reference)
 */

import { db } from "@workspace/db";
import {
  posOrdersTable,
  posOrderItemsTable,
  posCatalogItemsTable,
  posPaymentsTable,
  posRegisterSessionsTable,
} from "@workspace/db";
import { eq, and, inArray, isNull, sql } from "drizzle-orm";

// ── Domain types ────────────────────────────────────────────────────────────────

export interface DiscountInput {
  type: "percentage" | "fixed";
  /**
   * percentage: 0–100 (e.g. 10 = 10%)
   * fixed:      amount in cents (e.g. 500 = $5.00)
   */
  value: number;
  label: string;
}

export interface TaxInput {
  label: string;
  /** e.g. 8.5 for 8.5% sales tax */
  ratePercent: number;
}

export interface OrderItemInput {
  catalogItemId: string;
  quantity: number;
  /** Override the catalog list price (in cents). Requires audit in metadata. */
  unitPriceOverrideCents?: number;
  itemDiscount?: DiscountInput;
}

export interface CreateOrderInput {
  agencyId: number;
  /** Platform product row ID for the POS product (slug="pos") */
  posProductId: number;
  sessionId?: string;
  /** CRM contact ID — read-only link, no lifecycle ownership */
  contactId?: number;
  items: OrderItemInput[];
  orderDiscounts?: DiscountInput[];
  taxInputs?: TaxInput[];
  notes?: string;
  metadata?: Record<string, unknown>;
}

export interface UpdateOrderInput {
  /** Replaces the entire item list when provided */
  items?: OrderItemInput[];
  orderDiscounts?: DiscountInput[];
  taxInputs?: TaxInput[];
  contactId?: number;
  sessionId?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
}

export interface CheckoutInput {
  method: "cash" | "card" | "bank_transfer" | "mixed";
  amountCents: number;
  reference?: string;
  metadata?: Record<string, unknown>;
}

// ── Money helpers ───────────────────────────────────────────────────────────────

/** Apply a single discount to an amount; returns discount amount in cents. */
function applyDiscount(amountCents: number, discount: DiscountInput): number {
  if (discount.type === "percentage") {
    // floor prevents fractional cents; value is 0–100
    return Math.floor((amountCents * Math.min(discount.value, 100)) / 100);
  }
  // fixed: discount cannot exceed the amount being discounted
  return Math.min(discount.value, amountCents);
}

/**
 * Apply a chain of discounts sequentially on a running balance.
 * Each discount is computed on the balance AFTER previous discounts were applied.
 * Returns the total discount amount (sum of each step's reduction).
 */
function applyDiscountChain(
  startingCents: number,
  discounts: DiscountInput[],
): { totalDiscountCents: number; finalCents: number } {
  let balance = startingCents;
  let totalDiscountCents = 0;
  for (const d of discounts) {
    const cut = applyDiscount(balance, d);
    totalDiscountCents += cut;
    balance -= cut;
  }
  return { totalDiscountCents, finalCents: balance };
}

// ── Service ─────────────────────────────────────────────────────────────────────

export class POSOrderService {
  /**
   * Create a new order in draft state.
   *
   * Steps:
   *   1. Load and validate catalog items (must belong to the same agency, not deleted)
   *   2. Snapshot item data (name, sku, price) into order items
   *   3. Compute line totals with item-level discounts
   *   4. Compute order-level discount on the sum of line totals
   *   5. Compute tax on the post-discount subtotal
   *   6. Insert order + items atomically in a transaction
   */
  async createOrder(input: CreateOrderInput) {
    if (input.items.length === 0) {
      throw new POSError("ORDER_EMPTY", "An order must have at least one item");
    }

    // ── 1. Load catalog items ─────────────────────────────────────────────────
    const catalogItemIds = input.items.map((i) => i.catalogItemId);

    const catalogItems = await db
      .select()
      .from(posCatalogItemsTable)
      .where(
        and(
          eq(posCatalogItemsTable.agencyId, input.agencyId),
          inArray(posCatalogItemsTable.id, catalogItemIds),
          isNull(posCatalogItemsTable.deletedAt),
          eq(posCatalogItemsTable.isActive, true),
        ),
      );

    const catalogMap = new Map(catalogItems.map((c) => [c.id, c]));

    for (const itemInput of input.items) {
      if (!catalogMap.has(itemInput.catalogItemId)) {
        throw new POSError(
          "ITEM_NOT_FOUND",
          `Catalog item ${itemInput.catalogItemId} not found or unavailable`,
        );
      }
      if (itemInput.quantity < 1) {
        throw new POSError("INVALID_QUANTITY", "Item quantity must be at least 1");
      }
    }

    // ── 2 & 3. Build order items with snapshots and line totals ───────────────
    const orderItemValues: Array<{
      agencyId: number;
      catalogItemId: string;
      itemName: string;
      itemSku: string | undefined;
      unitPriceCents: number;
      unitPriceOverrideCents: number | undefined;
      quantity: number;
      itemDiscountCents: number;
      itemDiscount: DiscountInput | null;
      lineTotalCents: number;
      metadata: Record<string, unknown>;
    }> = [];

    let subtotalCents = 0;

    for (const itemInput of input.items) {
      const catalog = catalogMap.get(itemInput.catalogItemId)!;
      const effectiveUnitPrice =
        itemInput.unitPriceOverrideCents ?? catalog.priceCents;
      const grossLine = effectiveUnitPrice * itemInput.quantity;

      const itemDiscountCents = itemInput.itemDiscount
        ? applyDiscount(grossLine, itemInput.itemDiscount)
        : 0;

      const lineTotalCents = grossLine - itemDiscountCents;

      orderItemValues.push({
        agencyId: input.agencyId,
        catalogItemId: catalog.id,
        itemName: catalog.name,
        itemSku: catalog.sku ?? undefined,
        unitPriceCents: catalog.priceCents,
        unitPriceOverrideCents: itemInput.unitPriceOverrideCents,
        quantity: itemInput.quantity,
        itemDiscountCents,
        itemDiscount: itemInput.itemDiscount ?? null,
        lineTotalCents,
        metadata: {},
      });

      subtotalCents += lineTotalCents;
    }

    // ── 4. Order-level discounts ──────────────────────────────────────────────
    const orderDiscounts = input.orderDiscounts ?? [];
    const { totalDiscountCents: orderDiscountCents } = applyDiscountChain(
      subtotalCents,
      orderDiscounts,
    );
    const taxableAmount = subtotalCents - orderDiscountCents;

    // ── 5. Tax ────────────────────────────────────────────────────────────────
    const taxInputs = input.taxInputs ?? [];
    const taxBreakdown = taxInputs.map((t) => ({
      label: t.label,
      ratePercent: t.ratePercent,
      amountCents: Math.floor((taxableAmount * t.ratePercent) / 100),
    }));
    const taxCents = taxBreakdown.reduce((sum, t) => sum + t.amountCents, 0);
    const totalCents = taxableAmount + taxCents;

    // ── 6. Atomic insert ──────────────────────────────────────────────────────
    return db.transaction(async (tx) => {
      const [order] = await tx
        .insert(posOrdersTable)
        .values({
          agencyId: input.agencyId,
          posProductId: input.posProductId,
          sessionId: input.sessionId,
          contactId: input.contactId,
          status: "draft",
          subtotalCents,
          orderDiscountCents,
          taxCents,
          totalCents,
          orderDiscounts,
          taxBreakdown,
          notes: input.notes,
          metadata: input.metadata ?? {},
        })
        .returning();

      const items = await tx
        .insert(posOrderItemsTable)
        .values(orderItemValues.map((v) => ({ ...v, orderId: order.id })))
        .returning();

      return { order, items };
    });
  }

  /**
   * Fetch a single order with its items and payments.
   * Scoped to agencyId to prevent cross-agency data leakage.
   */
  async getOrder(agencyId: number, orderId: string) {
    const [order] = await db
      .select()
      .from(posOrdersTable)
      .where(
        and(
          eq(posOrdersTable.id, orderId),
          eq(posOrdersTable.agencyId, agencyId),
          isNull(posOrdersTable.deletedAt),
        ),
      );

    if (!order) return null;

    const [items, payments] = await Promise.all([
      db
        .select()
        .from(posOrderItemsTable)
        .where(eq(posOrderItemsTable.orderId, orderId)),
      db
        .select()
        .from(posPaymentsTable)
        .where(eq(posPaymentsTable.orderId, orderId)),
    ]);

    return { order, items, payments };
  }

  /**
   * Update a draft order — replaces items and/or discounts.
   *
   * Business rule: orders can only be modified in 'draft' status.
   * Once checkout begins (pending_payment) or completes (paid), the order is immutable.
   */
  async updateOrder(agencyId: number, orderId: string, input: UpdateOrderInput) {
    const [existing] = await db
      .select()
      .from(posOrdersTable)
      .where(
        and(
          eq(posOrdersTable.id, orderId),
          eq(posOrdersTable.agencyId, agencyId),
          isNull(posOrdersTable.deletedAt),
        ),
      );

    if (!existing) throw new POSError("ORDER_NOT_FOUND", "Order not found");
    if (existing.status !== "draft") {
      throw new POSError(
        "ORDER_NOT_MODIFIABLE",
        `Order cannot be modified in '${existing.status}' status`,
      );
    }

    return db.transaction(async (tx) => {
      // When items are provided, replace the entire item list
      if (input.items !== undefined) {
        await tx
          .delete(posOrderItemsTable)
          .where(eq(posOrderItemsTable.orderId, orderId));

        // Re-use the create logic to get a fresh order with the new items
        // We build a temporary CreateOrderInput and compute totals
        const tempInput: CreateOrderInput = {
          agencyId,
          posProductId: existing.posProductId,
          sessionId: input.sessionId ?? existing.sessionId ?? undefined,
          contactId: input.contactId ?? existing.contactId ?? undefined,
          items: input.items,
          orderDiscounts: input.orderDiscounts ?? (existing.orderDiscounts as DiscountInput[]),
          taxInputs: input.taxInputs,
          notes: input.notes ?? existing.notes ?? undefined,
          metadata: input.metadata ?? (existing.metadata as Record<string, unknown>),
        };

        // Compute totals (same logic as createOrder)
        const catalogItemIds = tempInput.items.map((i) => i.catalogItemId);
        const catalogItems = await tx
          .select()
          .from(posCatalogItemsTable)
          .where(
            and(
              eq(posCatalogItemsTable.agencyId, agencyId),
              inArray(posCatalogItemsTable.id, catalogItemIds),
              isNull(posCatalogItemsTable.deletedAt),
              eq(posCatalogItemsTable.isActive, true),
            ),
          );

        const catalogMap = new Map(catalogItems.map((c) => [c.id, c]));

        for (const itemInput of tempInput.items) {
          if (!catalogMap.has(itemInput.catalogItemId)) {
            throw new POSError("ITEM_NOT_FOUND", `Catalog item ${itemInput.catalogItemId} not found`);
          }
          if (itemInput.quantity < 1) {
            throw new POSError("INVALID_QUANTITY", "Item quantity must be at least 1");
          }
        }

        const orderItemValues = tempInput.items.map((itemInput) => {
          const catalog = catalogMap.get(itemInput.catalogItemId)!;
          const effectiveUnitPrice = itemInput.unitPriceOverrideCents ?? catalog.priceCents;
          const grossLine = effectiveUnitPrice * itemInput.quantity;
          const itemDiscountCents = itemInput.itemDiscount
            ? applyDiscount(grossLine, itemInput.itemDiscount)
            : 0;
          return {
            orderId,
            agencyId,
            catalogItemId: catalog.id,
            itemName: catalog.name,
            itemSku: catalog.sku ?? undefined,
            unitPriceCents: catalog.priceCents,
            unitPriceOverrideCents: itemInput.unitPriceOverrideCents,
            quantity: itemInput.quantity,
            itemDiscountCents,
            itemDiscount: itemInput.itemDiscount ?? null,
            lineTotalCents: grossLine - itemDiscountCents,
            metadata: {},
          };
        });

        await tx.insert(posOrderItemsTable).values(orderItemValues);

        const subtotalCents = orderItemValues.reduce((s, i) => s + i.lineTotalCents, 0);
        const orderDiscounts = tempInput.orderDiscounts ?? [];
        const { totalDiscountCents: orderDiscountCents } = applyDiscountChain(subtotalCents, orderDiscounts);
        const taxableAmount = subtotalCents - orderDiscountCents;
        const taxBreakdown = (tempInput.taxInputs ?? []).map((t) => ({
          label: t.label,
          ratePercent: t.ratePercent,
          amountCents: Math.floor((taxableAmount * t.ratePercent) / 100),
        }));
        const taxCents = taxBreakdown.reduce((s, t) => s + t.amountCents, 0);

        const [updated] = await tx
          .update(posOrdersTable)
          .set({
            subtotalCents,
            orderDiscountCents,
            taxCents,
            totalCents: taxableAmount + taxCents,
            orderDiscounts,
            taxBreakdown,
            contactId: tempInput.contactId,
            sessionId: tempInput.sessionId,
            notes: tempInput.notes,
            metadata: tempInput.metadata,
            updatedAt: new Date(),
          })
          .where(eq(posOrdersTable.id, orderId))
          .returning();

        return updated;
      }

      // No item changes — just update scalar fields
      const updates: Partial<typeof posOrdersTable.$inferInsert> = { updatedAt: new Date() };
      if (input.contactId !== undefined) updates.contactId = input.contactId;
      if (input.sessionId !== undefined) updates.sessionId = input.sessionId;
      if (input.notes !== undefined) updates.notes = input.notes;
      if (input.metadata !== undefined) updates.metadata = input.metadata;

      const [updated] = await tx
        .update(posOrdersTable)
        .set(updates)
        .where(eq(posOrdersTable.id, orderId))
        .returning();

      return updated;
    });
  }

  /**
   * Checkout — transitions an order to 'paid'.
   *
   * Steps:
   *   1. Validate order is in a checkoutable state (draft or pending_payment)
   *   2. Transition to pending_payment (idempotent if already there)
   *   3. Create a completed payment record
   *   4. Transition order to 'paid'
   *
   * For partial payment support (future): allow multiple checkout calls; transition
   * to 'paid' only when sum(completedPayments) >= order.totalCents.
   */
  async checkout(agencyId: number, orderId: string, payment: CheckoutInput) {
    return db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(posOrdersTable)
        .where(
          and(
            eq(posOrdersTable.id, orderId),
            eq(posOrdersTable.agencyId, agencyId),
            isNull(posOrdersTable.deletedAt),
          ),
        )
        .for("update"); // lock row to prevent concurrent checkout races

      if (!order) throw new POSError("ORDER_NOT_FOUND", "Order not found");

      if (order.status === "paid") {
        throw new POSError("ORDER_ALREADY_PAID", "Order has already been paid");
      }
      if (order.status === "void") {
        throw new POSError("ORDER_VOIDED", "Cannot checkout a voided order");
      }
      if (order.status === "refunded") {
        throw new POSError("ORDER_REFUNDED", "Cannot checkout a refunded order");
      }

      if (payment.amountCents <= 0) {
        throw new POSError("INVALID_PAYMENT_AMOUNT", "Payment amount must be positive");
      }

      // Record the payment as completed
      const [newPayment] = await tx
        .insert(posPaymentsTable)
        .values({
          orderId,
          agencyId,
          method: payment.method,
          status: "completed",
          amountCents: payment.amountCents,
          reference: payment.reference,
          metadata: payment.metadata ?? {},
          processedAt: new Date(),
        })
        .returning();

      // Sum all completed payments to determine if order is fully paid
      const paymentTotals = await tx
        .select({ total: sql<number>`sum(amount_cents)` })
        .from(posPaymentsTable)
        .where(
          and(
            eq(posPaymentsTable.orderId, orderId),
            eq(posPaymentsTable.status, "completed"),
          ),
        );

      const totalPaidCents = Number(paymentTotals[0]?.total ?? 0);
      const newStatus = totalPaidCents >= order.totalCents ? "paid" : "pending_payment";

      const [updatedOrder] = await tx
        .update(posOrdersTable)
        .set({ status: newStatus, updatedAt: new Date() })
        .where(eq(posOrdersTable.id, orderId))
        .returning();

      return { order: updatedOrder, payment: newPayment };
    });
  }

  /**
   * Refund — transitions a paid order to 'refunded'.
   *
   * Creates a refund payment record with a negative amountCents.
   * For partial refunds (future): allow refundAmountCents < order.totalCents.
   */
  async refundOrder(
    agencyId: number,
    orderId: string,
    options: { reason?: string; refundAmountCents?: number } = {},
  ) {
    return db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(posOrdersTable)
        .where(
          and(
            eq(posOrdersTable.id, orderId),
            eq(posOrdersTable.agencyId, agencyId),
            isNull(posOrdersTable.deletedAt),
          ),
        )
        .for("update");

      if (!order) throw new POSError("ORDER_NOT_FOUND", "Order not found");
      if (order.status !== "paid") {
        throw new POSError(
          "ORDER_NOT_REFUNDABLE",
          `Only paid orders can be refunded. Current status: ${order.status}`,
        );
      }

      const refundCents = options.refundAmountCents ?? order.totalCents;

      const [refundPayment] = await tx
        .insert(posPaymentsTable)
        .values({
          orderId,
          agencyId,
          method: "mixed", // actual method resolved from original payments in practice
          status: "refunded",
          amountCents: -refundCents, // negative = money out
          metadata: { refundReason: options.reason ?? "" },
          processedAt: new Date(),
        })
        .returning();

      const [updatedOrder] = await tx
        .update(posOrdersTable)
        .set({
          status: "refunded",
          metadata: {
            ...(order.metadata as Record<string, unknown>),
            refundReason: options.reason,
          },
          updatedAt: new Date(),
        })
        .where(eq(posOrdersTable.id, orderId))
        .returning();

      return { order: updatedOrder, refundPayment };
    });
  }

  /**
   * Void — cancels an order before payment.
   * Allowed from: draft, pending_payment.
   */
  async voidOrder(
    agencyId: number,
    orderId: string,
    options: { reason?: string } = {},
  ) {
    const [order] = await db
      .select()
      .from(posOrdersTable)
      .where(
        and(
          eq(posOrdersTable.id, orderId),
          eq(posOrdersTable.agencyId, agencyId),
          isNull(posOrdersTable.deletedAt),
        ),
      );

    if (!order) throw new POSError("ORDER_NOT_FOUND", "Order not found");
    if (order.status === "paid") {
      throw new POSError("ORDER_PAID", "Paid orders must be refunded, not voided");
    }
    if (order.status === "void") {
      throw new POSError("ORDER_ALREADY_VOIDED", "Order is already voided");
    }

    const [updated] = await db
      .update(posOrdersTable)
      .set({
        status: "void",
        metadata: {
          ...(order.metadata as Record<string, unknown>),
          voidReason: options.reason,
        },
        updatedAt: new Date(),
      })
      .where(eq(posOrdersTable.id, orderId))
      .returning();

    return updated;
  }
}

// ── Domain error ────────────────────────────────────────────────────────────────

export class POSError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "POSError";
  }
}

export const posOrderService = new POSOrderService();
