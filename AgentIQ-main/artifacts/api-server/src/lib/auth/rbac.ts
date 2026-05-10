/**
 * RBAC Engine — resolves effective permissions for a user in a given context.
 *
 * Resolution order:
 *   1. superadmin → all permissions granted, no further checks
 *   2. Agency context: role_grants ∪ explicit_overrides (JSONB)
 *   3. Account context: role_grants ∪ explicit_overrides (JSONB)
 *   4. Scoped visibility is checked separately (canAccessAccount)
 */

import { db, usersTable, agencyMembersTable, accountMembersTable, accountsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import type { Permission } from "./permissions";
import { getAgencyRoleGrants, getAccountRoleGrants } from "./permissions";

// ── Resolved permissions context ──────────────────────────────────────────────
export interface PermissionContext {
  /** Agency-level membership (if checking agency access) */
  agencyId?: number;
  /** Account-level membership (if checking account access) */
  accountId?: number;
}

// ── Cache (per-request, not shared) ──────────────────────────────────────────
// We intentionally do NOT cache across requests — memberships change and
// caching stale permissions is a security risk.

// ── Core resolver ─────────────────────────────────────────────────────────────
export async function resolveUserPermissions(
  userId: number,
  ctx: PermissionContext,
): Promise<Set<Permission>> {
  const [user] = await db
    .select({ systemRole: usersTable.systemRole, status: usersTable.status })
    .from(usersTable)
    .where(eq(usersTable.id, userId));

  if (!user || user.status !== "active") return new Set();

  // Superadmin bypasses all checks
  if (user.systemRole === "superadmin") {
    const { PERMISSIONS } = await import("./permissions");
    return new Set(Object.values(PERMISSIONS) as Permission[]);
  }

  // Start from empty set
  const effective = new Set<Permission>();

  // ── Agency-level permissions ──────────────────────────────────────────────
  if (ctx.agencyId !== undefined) {
    const [member] = await db
      .select()
      .from(agencyMembersTable)
      .where(
        and(
          eq(agencyMembersTable.agencyId, ctx.agencyId),
          eq(agencyMembersTable.userId, userId),
        ),
      );

    if (member && member.isAccepted) {
      const roleGrants = getAgencyRoleGrants(member.role);
      roleGrants.forEach((p) => effective.add(p));

      // Apply JSONB overrides: true = grant, false = revoke
      const overrides = (member.permissions as Record<string, boolean>) ?? {};
      for (const [perm, granted] of Object.entries(overrides)) {
        if (granted) effective.add(perm as Permission);
        else effective.delete(perm as Permission);
      }
    }
  }

  // ── Account-level permissions ─────────────────────────────────────────────
  if (ctx.accountId !== undefined) {
    const [member] = await db
      .select()
      .from(accountMembersTable)
      .where(
        and(
          eq(accountMembersTable.accountId, ctx.accountId),
          eq(accountMembersTable.userId, userId),
        ),
      );

    if (member && member.isAccepted) {
      const roleGrants = getAccountRoleGrants(member.role);
      roleGrants.forEach((p) => effective.add(p));

      const overrides = (member.permissions as Record<string, boolean>) ?? {};
      for (const [perm, granted] of Object.entries(overrides)) {
        if (granted) effective.add(perm as Permission);
        else effective.delete(perm as Permission);
      }
    }
  }

  return effective;
}

// ── Access checks ─────────────────────────────────────────────────────────────

/** Returns true if the user has an accepted membership in the agency. */
export async function canAccessAgency(
  userId: number,
  agencyId: number,
): Promise<boolean> {
  const [user] = await db
    .select({ systemRole: usersTable.systemRole, status: usersTable.status })
    .from(usersTable)
    .where(eq(usersTable.id, userId));

  if (!user || user.status !== "active") return false;
  if (user.systemRole === "superadmin") return true;

  const [member] = await db
    .select({ id: agencyMembersTable.id })
    .from(agencyMembersTable)
    .where(
      and(
        eq(agencyMembersTable.agencyId, agencyId),
        eq(agencyMembersTable.userId, userId),
      ),
    );

  return !!member;
}

/**
 * Returns true if the user can access the account.
 *
 * Access is granted when:
 *  - User is superadmin
 *  - User has a direct account_members row (accepted)
 *  - User is an accepted agency member of the agency that owns the account
 */
export async function canAccessAccount(
  userId: number,
  accountId: number,
): Promise<boolean> {
  const [user] = await db
    .select({ systemRole: usersTable.systemRole, status: usersTable.status })
    .from(usersTable)
    .where(eq(usersTable.id, userId));

  if (!user || user.status !== "active") return false;
  if (user.systemRole === "superadmin") return true;

  // Direct account membership
  const [directMember] = await db
    .select({ id: accountMembersTable.id })
    .from(accountMembersTable)
    .where(
      and(
        eq(accountMembersTable.accountId, accountId),
        eq(accountMembersTable.userId, userId),
      ),
    );

  if (directMember) return true;

  // Agency-inherited access: check if account's agency has this user as member
  const [account] = await db
    .select({ agencyId: accountsTable.agencyId })
    .from(accountsTable)
    .where(eq(accountsTable.id, accountId));

  if (!account?.agencyId) return false;

  const [agencyMember] = await db
    .select({ id: agencyMembersTable.id })
    .from(agencyMembersTable)
    .where(
      and(
        eq(agencyMembersTable.agencyId, account.agencyId),
        eq(agencyMembersTable.userId, userId),
      ),
    );

  return !!agencyMember;
}

/** Check if resolved permissions include a specific permission. */
export async function hasPermission(
  userId: number,
  permission: Permission,
  ctx: PermissionContext,
): Promise<boolean> {
  const perms = await resolveUserPermissions(userId, ctx);
  return perms.has(permission);
}

// ── Membership summary (for /auth/me) ─────────────────────────────────────────
export interface UserMembershipsResult {
  agencies: Array<{
    agencyId: number;
    role: string;
    permissions: Record<string, boolean>;
  }>;
  accounts: Array<{
    accountId: number;
    role: string;
    permissions: Record<string, boolean>;
  }>;
}

export async function getUserMemberships(
  userId: number,
): Promise<UserMembershipsResult> {
  const [agencyRows, accountRows] = await Promise.all([
    db
      .select({
        agencyId: agencyMembersTable.agencyId,
        role: agencyMembersTable.role,
        permissions: agencyMembersTable.permissions,
      })
      .from(agencyMembersTable)
      .where(eq(agencyMembersTable.userId, userId)),
    db
      .select({
        accountId: accountMembersTable.accountId,
        role: accountMembersTable.role,
        permissions: accountMembersTable.permissions,
      })
      .from(accountMembersTable)
      .where(eq(accountMembersTable.userId, userId)),
  ]);

  return {
    agencies: agencyRows.map((r) => ({
      agencyId: r.agencyId,
      role: r.role,
      permissions: (r.permissions as Record<string, boolean>) ?? {},
    })),
    accounts: accountRows.map((r) => ({
      accountId: r.accountId,
      role: r.role,
      permissions: (r.permissions as Record<string, boolean>) ?? {},
    })),
  };
}
