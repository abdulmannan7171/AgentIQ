import {
  pgTable,
  text,
  serial,
  integer,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const auditLogsTable = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    // Who performed the action (null = system/flow executor)
    userId: integer("user_id").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    // Tenant scoping — at least one must be set
    agencyId: integer("agency_id"),
    accountId: integer("account_id"),
    // What happened
    action: text("action").notNull(), // e.g. "contact.create", "flow.delete", "auth.login"
    entityType: text("entity_type").notNull(), // e.g. "contact", "flow", "deal", "session"
    entityId: text("entity_id"), // string to support both int IDs and UUIDs
    // Full JSON snapshot before the mutation (null for creates)
    before: jsonb("before").$type<Record<string, unknown> | null>().default(null),
    // Full JSON snapshot after the mutation (null for deletes)
    after: jsonb("after").$type<Record<string, unknown> | null>().default(null),
    // Request metadata
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    // Optional human-readable summary
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("audit_logs_user_id_idx").on(t.userId),
    index("audit_logs_agency_id_idx").on(t.agencyId),
    index("audit_logs_account_id_idx").on(t.accountId),
    index("audit_logs_entity_type_idx").on(t.entityType),
    index("audit_logs_action_idx").on(t.action),
    index("audit_logs_created_at_idx").on(t.createdAt),
  ],
);

export type AuditLog = typeof auditLogsTable.$inferSelect;
export type InsertAuditLog = typeof auditLogsTable.$inferInsert;
