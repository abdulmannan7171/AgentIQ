import {
  pgTable,
  text,
  serial,
  timestamp,
  pgEnum,
  boolean,
  index,
} from "drizzle-orm/pg-core";

export const systemRoleEnum = pgEnum("system_role", ["superadmin", "user"]);
export const userStatusEnum = pgEnum("user_status", [
  "active",
  "inactive",
  "suspended",
]);

export const usersTable = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    // Ory Kratos identity ID (uuid from Kratos; null for locally-created users)
    kratosId: text("kratos_id").unique(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash"),
    firstName: text("first_name").notNull().default(""),
    lastName: text("last_name").notNull().default(""),
    avatar: text("avatar"),
    phone: text("phone"),
    systemRole: systemRoleEnum("system_role").notNull().default("user"),
    status: userStatusEnum("status").notNull().default("active"),
    isTemporaryPassword: boolean("is_temporary_password").notNull().default(false),
    passwordResetToken: text("password_reset_token"),
    passwordResetExpiry: timestamp("password_reset_expiry", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    lastLoginIp: text("last_login_ip"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("users_email_idx").on(t.email)],
);

export type User = typeof usersTable.$inferSelect;
export type InsertUser = typeof usersTable.$inferInsert;
