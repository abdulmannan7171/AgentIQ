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
import { accountsTable } from "./accounts";

export const accountRoleEnum = pgEnum("account_role", [
  "admin",
  "manager",
  "agent",
  "viewer",
]);

export const accountMembersTable = pgTable(
  "account_members",
  {
    id: serial("id").primaryKey(),
    accountId: integer("account_id")
      .notNull()
      .references(() => accountsTable.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    role: accountRoleEnum("role").notNull().default("viewer"),
    // JSONB: explicit per-permission overrides beyond the role
    permissions: jsonb("permissions").$type<Record<string, boolean>>().default({}),
    // Scoped visibility: null means no restriction; array means only these IDs
    visiblePipelineIds: jsonb("visible_pipeline_ids").$type<number[] | null>().default(null),
    visibleContactTags: jsonb("visible_contact_tags").$type<string[] | null>().default(null),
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
    unique("account_members_unique").on(t.accountId, t.userId),
    index("account_members_account_id_idx").on(t.accountId),
    index("account_members_user_id_idx").on(t.userId),
  ],
);

export type AccountMember = typeof accountMembersTable.$inferSelect;
export type InsertAccountMember = typeof accountMembersTable.$inferInsert;
