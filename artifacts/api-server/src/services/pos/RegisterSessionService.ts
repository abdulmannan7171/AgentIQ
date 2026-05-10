/**
 * RegisterSessionService — domain use-cases for POS register sessions.
 *
 * A register session represents a cashier's shift at the drawer.
 * Business rules enforced here:
 *   - Only one session may be open per agency at a time (single-terminal assumption).
 *     If multi-terminal support is needed later, add a `terminalId` discriminator
 *     in metadata and change the uniqueness check accordingly.
 *   - A session must be open to create orders against it (enforced in routes,
 *     not in this service, to keep concerns separate).
 *   - Closing a session computes and stores summary totals for fast reporting.
 */

import { db } from "@workspace/db";
import {
  posRegisterSessionsTable,
  posOrdersTable,
  posPaymentsTable,
} from "@workspace/db";
import { eq, and, isNull, desc, sql } from "drizzle-orm";
import { POSError } from "./POSOrderService.js";

export interface OpenSessionInput {
  agencyId: number;
  openedByUserId: number;
  openingBalanceCents: number;
  notes?: string;
  /** e.g. { terminalId: "terminal-1", location: "Front Counter" } */
  metadata?: Record<string, unknown>;
}

export interface CloseSessionInput {
  closedByUserId: number;
  closingBalanceCents: number;
  notes?: string;
}

export class RegisterSessionService {
  /**
   * List sessions for an agency, newest first.
   * Pass `status` to filter by open/closed.
   */
  async listSessions(agencyId: number, status?: "open" | "closed") {
    const conditions = [eq(posRegisterSessionsTable.agencyId, agencyId)];
    if (status) {
      conditions.push(eq(posRegisterSessionsTable.status, status));
    }

    return db
      .select()
      .from(posRegisterSessionsTable)
      .where(and(...conditions))
      .orderBy(desc(posRegisterSessionsTable.openedAt));
  }

  /**
   * Get the currently open session for an agency.
   * Returns null if no session is open.
   */
  async getOpenSession(agencyId: number) {
    const [session] = await db
      .select()
      .from(posRegisterSessionsTable)
      .where(
        and(
          eq(posRegisterSessionsTable.agencyId, agencyId),
          eq(posRegisterSessionsTable.status, "open"),
        ),
      )
      .limit(1);

    return session ?? null;
  }

  /**
   * Open a new register session.
   *
   * Business rule: only one open session per agency at a time.
   * If your deployment needs per-terminal sessions, extend the uniqueness
   * check to also compare metadata.terminalId.
   */
  async openSession(input: OpenSessionInput) {
    const existing = await this.getOpenSession(input.agencyId);
    if (existing) {
      throw new POSError(
        "SESSION_ALREADY_OPEN",
        `A session is already open (id: ${existing.id}). Close it before opening a new one.`,
      );
    }

    if (input.openingBalanceCents < 0) {
      throw new POSError(
        "INVALID_BALANCE",
        "Opening balance cannot be negative",
      );
    }

    const [session] = await db
      .insert(posRegisterSessionsTable)
      .values({
        agencyId: input.agencyId,
        openedByUserId: input.openedByUserId,
        status: "open",
        openingBalanceCents: input.openingBalanceCents,
        notes: input.notes,
        metadata: input.metadata ?? {},
      })
      .returning();

    return session;
  }

  /**
   * Close a session and compute summary totals.
   *
   * Summary totals stored at close time (denormalized for fast reporting):
   *   totalSalesCents          — sum of completed payment amounts (excl. refunds)
   *   totalRefundsCents        — absolute value of sum of refund payments
   *   cashSalesCents           — completed cash payments
   *   cardSalesCents           — completed card payments
   *   orderCount               — number of non-void, non-draft orders in session
   *   expectedCashInDrawerCents — openingBalance + cashSalesCents - cashRefundsCents
   *   floatVarianceCents        — closingBalance - expectedCashInDrawerCents
   */
  async closeSession(
    agencyId: number,
    sessionId: string,
    input: CloseSessionInput,
  ) {
    const [session] = await db
      .select()
      .from(posRegisterSessionsTable)
      .where(
        and(
          eq(posRegisterSessionsTable.id, sessionId),
          eq(posRegisterSessionsTable.agencyId, agencyId),
        ),
      );

    if (!session) throw new POSError("SESSION_NOT_FOUND", "Session not found");
    if (session.status === "closed") {
      throw new POSError("SESSION_ALREADY_CLOSED", "Session is already closed");
    }

    if (input.closingBalanceCents < 0) {
      throw new POSError("INVALID_BALANCE", "Closing balance cannot be negative");
    }

    // ── Compute summary totals ──────────────────────────────────────────────

    // All paid orders in this session
    const orderRows = await db
      .select({ id: posOrdersTable.id, status: posOrdersTable.status })
      .from(posOrdersTable)
      .where(
        and(
          eq(posOrdersTable.sessionId, sessionId),
          eq(posOrdersTable.agencyId, agencyId),
        ),
      );

    const orderIds = orderRows.map((o) => o.id);
    const orderCount = orderRows.filter(
      (o) => o.status !== "draft" && o.status !== "void",
    ).length;

    // Aggregate payments for those orders
    interface PaymentAgg {
      method: string;
      status: string;
      total: string;
    }

    let paymentAggs: PaymentAgg[] = [];
    if (orderIds.length > 0) {
      paymentAggs = await db
        .select({
          method: posPaymentsTable.method,
          status: posPaymentsTable.status,
          total: sql<string>`sum(amount_cents)::text`,
        })
        .from(posPaymentsTable)
        .where(
          and(
            eq(posPaymentsTable.agencyId, agencyId),
            // Only payments for orders in this session
            // Drizzle doesn't support inArray with a subquery easily, so we filter by known orderIds
            orderIds.length > 0
              ? sql`order_id = ANY(${sql.raw(
                  `ARRAY[${orderIds.map((id) => `'${id}'`).join(",")}]::uuid[]`,
                )})`
              : sql`false`,
          ),
        )
        .groupBy(posPaymentsTable.method, posPaymentsTable.status) as PaymentAgg[];
    }

    const getAgg = (method: string, status: string) =>
      Number(
        paymentAggs.find((a) => a.method === method && a.status === status)
          ?.total ?? 0,
      );

    const cashSalesCents = getAgg("cash", "completed");
    const cardSalesCents = getAgg("card", "completed");
    const totalSalesCents =
      paymentAggs
        .filter((a) => a.status === "completed")
        .reduce((s, a) => s + Number(a.total), 0);
    const totalRefundsCents = Math.abs(
      paymentAggs
        .filter((a) => a.status === "refunded")
        .reduce((s, a) => s + Number(a.total), 0),
    );
    const cashRefundsCents = Math.abs(getAgg("cash", "refunded"));

    const expectedCashInDrawerCents =
      session.openingBalanceCents + cashSalesCents - cashRefundsCents;
    const floatVarianceCents =
      input.closingBalanceCents - expectedCashInDrawerCents;

    const summary = {
      totalSalesCents,
      totalRefundsCents,
      cashSalesCents,
      cardSalesCents,
      orderCount,
      expectedCashInDrawerCents,
      floatVarianceCents,
    };

    // ── Persist close ───────────────────────────────────────────────────────
    const [closed] = await db
      .update(posRegisterSessionsTable)
      .set({
        status: "closed",
        closedByUserId: input.closedByUserId,
        closingBalanceCents: input.closingBalanceCents,
        closedAt: new Date(),
        notes: input.notes ?? session.notes,
        summary,
      })
      .where(eq(posRegisterSessionsTable.id, sessionId))
      .returning();

    return closed;
  }
}

export const registerSessionService = new RegisterSessionService();
