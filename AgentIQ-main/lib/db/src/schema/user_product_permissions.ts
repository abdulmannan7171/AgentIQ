import {
  pgTable,
  serial,
  integer,
  text,
  boolean,
  timestamp,
  index,
  unique,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { agenciesTable } from "./agencies";
import { productsTable } from "./products";

/**
 * user_product_permissions — per-user product permission overrides.
 *
 * The "user layer" of the 5-layer permission fence:
 * Platform → Product → Agency → Account → User
 *
 * Each row explicitly grants or denies a single product permission
 * for a specific user within a specific agency context.
 * Deny (granted=false) always wins over grant.
 */
export const userProductPermissionsTable = pgTable(
  "user_product_permissions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    agencyId: integer("agency_id")
      .notNull()
      .references(() => agenciesTable.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => productsTable.id, { onDelete: "cascade" }),
    /** Permission key matching a product_permissions.permissionKey */
    permissionKey: text("permission_key").notNull(),
    /** true = explicitly grant, false = explicitly deny (deny wins) */
    granted: boolean("granted").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("user_product_permissions_unique").on(
      t.userId,
      t.agencyId,
      t.productId,
      t.permissionKey,
    ),
    index("user_product_permissions_user_agency_idx").on(t.userId, t.agencyId),
  ],
);

export type UserProductPermission = typeof userProductPermissionsTable.$inferSelect;
export type InsertUserProductPermission = typeof userProductPermissionsTable.$inferInsert;
