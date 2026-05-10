import {
  pgTable,
  text,
  serial,
  integer,
  jsonb,
  boolean,
  timestamp,
  pgEnum,
  index,
  unique,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { agenciesTable } from "./agencies";

export const agencyRoleEnum = pgEnum("agency_role", [
  "owner",
  "admin",
  "manager",
  "viewer",
]);

export const agencyMembersTable = pgTable(
  "agency_members",
  {
    id: serial("id").primaryKey(),
    agencyId: integer("agency_id")
      .notNull()
      .references(() => agenciesTable.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    role: agencyRoleEnum("role").notNull().default("viewer"),
    // JSONB: explicit permission overrides that merge on top of role defaults.
    // Format: { "contacts:read": true, "billing:manage": false, ... }
    permissions: jsonb("permissions").$type<Record<string, boolean>>().default({}),
    invitedByUserId: integer("invited_by_user_id").references(
      () => usersTable.id,
    ),
    inviteEmail: text("invite_email"),
    isAccepted: boolean("is_accepted").notNull().default(false),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("agency_members_unique").on(t.agencyId, t.userId),
    index("agency_members_agency_id_idx").on(t.agencyId),
    index("agency_members_user_id_idx").on(t.userId),
  ],
);

export type AgencyMember = typeof agencyMembersTable.$inferSelect;
export type InsertAgencyMember = typeof agencyMembersTable.$inferInsert;
