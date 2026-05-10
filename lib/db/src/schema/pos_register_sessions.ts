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
import { usersTable } from "./users";

/**
 * pos_register_sessions — a cashier's shift at the register.
 *
 * A session represents the time span between opening and closing the register drawer.
 * In real POS deployments each physical terminal is associated with one open session
 * at a time. Business logic enforces: only one open session per agency (or per terminal
 * if terminalId metadata is used).
 *
 * Session lifecycle:
 *   open → closed
 *
 * Orders created during a session reference this table via sessionId.
 * Session totals are computed and stored in `summary` at close time for fast reporting.
 */
export const posRegisterSessionsTable = pgTable(
  "pos_register_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    agencyId: integer("agency_id")
      .notNull()
      .references(() => agenciesTable.id, { onDelete: "cascade" }),

    openedByUserId: integer("opened_by_user_id")
      .notNull()
      .references(() => usersTable.id),

    /** Populated when status transitions to 'closed' */
    closedByUserId: integer("closed_by_user_id")
      .references(() => usersTable.id),

    status: text("status", { enum: ["open", "closed"] })
      .notNull()
      .default("open"),

    /** Physical cash counted in the drawer before sales begin, in cents */
    openingBalanceCents: integer("opening_balance_cents").notNull().default(0),

    /**
     * Physical cash counted at close. Should equal:
     *   openingBalance + totalCashSalesCents - totalCashPayoutsOrRefundsCents
     * Discrepancy = float difference (loss/gain) which can be logged in metadata.
     */
    closingBalanceCents: integer("closing_balance_cents"),

    openedAt: timestamp("opened_at", { withTimezone: true }).notNull().defaultNow(),

    closedAt: timestamp("closed_at", { withTimezone: true }),

    /**
     * Summary totals injected at session close. Denormalized for reporting speed.
     * Shape: {
     *   totalSalesCents: number,
     *   totalRefundsCents: number,
     *   orderCount: number,
     *   cashSalesCents: number,
     *   cardSalesCents: number,
     *   expectedCashInDrawerCents: number,
     * }
     */
    summary: jsonb("summary").$type<Record<string, unknown>>().notNull().default({}),

    notes: text("notes"),

    /**
     * Extensible metadata.
     * Common fields: { terminalId: string, terminalName: string, location: string }
     */
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => [
    index("pos_register_sessions_agency_id_idx").on(t.agencyId),
    // Fast lookup of the current open session for an agency
    index("pos_register_sessions_agency_status_idx").on(t.agencyId, t.status),
  ],
);

export type POSRegisterSession = typeof posRegisterSessionsTable.$inferSelect;
export type InsertPOSRegisterSession = typeof posRegisterSessionsTable.$inferInsert;
