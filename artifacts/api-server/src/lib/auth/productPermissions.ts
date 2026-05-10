/**
 * Product permission resolution — the "product" and "user" layers of the
 * 5-layer permission fence:
 *
 *   Platform → Product → Agency → Account → User
 *
 * Resolves the effective product-scoped permissions for a user within an
 * agency context. Considers:
 *   1. Product assignment (must be enabled + not expired)
 *   2. Default permissions from product_permissions (isDefault=true)
 *   3. User-level overrides from user_product_permissions (deny wins)
 */

import {
  db,
  usersTable,
  productsTable,
  agencyProductsTable,
  productPermissionsTable,
  userProductPermissionsTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";

/**
 * Resolves the effective product permissions for a specific user, agency,
 * and product. Returns an empty set if the product is not assigned or
 * the user has no access.
 */
export async function resolveEffectiveProductPermissions(
  userId: number,
  agencyId: number,
  productSlug: string,
): Promise<Set<string>> {
  // 1. Check user is active, superadmin gets all
  const [user] = await db
    .select({ systemRole: usersTable.systemRole, status: usersTable.status })
    .from(usersTable)
    .where(eq(usersTable.id, userId));

  if (!user || user.status !== "active") return new Set();

  // 2. Resolve product + assignment
  const [assignment] = await db
    .select({
      productId: productsTable.id,
      isEnabled: agencyProductsTable.isEnabled,
      expiresAt: agencyProductsTable.expiresAt,
    })
    .from(productsTable)
    .innerJoin(
      agencyProductsTable,
      and(
        eq(agencyProductsTable.productId, productsTable.id),
        eq(agencyProductsTable.agencyId, agencyId),
      ),
    )
    .where(eq(productsTable.slug, productSlug));

  if (!assignment) return new Set();
  if (!assignment.isEnabled) return new Set();
  if (assignment.expiresAt && assignment.expiresAt < new Date()) return new Set();

  const productId = assignment.productId;

  // 3. Superadmin gets all product permissions
  if (user.systemRole === "superadmin") {
    const allPerms = await db
      .select({ permissionKey: productPermissionsTable.permissionKey })
      .from(productPermissionsTable)
      .where(eq(productPermissionsTable.productId, productId));

    return new Set(allPerms.map((p) => p.permissionKey));
  }

  // 4. Start with default permissions
  const defaultPerms = await db
    .select({ permissionKey: productPermissionsTable.permissionKey })
    .from(productPermissionsTable)
    .where(
      and(
        eq(productPermissionsTable.productId, productId),
        eq(productPermissionsTable.isDefault, true),
      ),
    );

  const effective = new Set(defaultPerms.map((p) => p.permissionKey));

  // 5. Apply user-level overrides (deny wins)
  const overrides = await db
    .select({
      permissionKey: userProductPermissionsTable.permissionKey,
      granted: userProductPermissionsTable.granted,
    })
    .from(userProductPermissionsTable)
    .where(
      and(
        eq(userProductPermissionsTable.userId, userId),
        eq(userProductPermissionsTable.agencyId, agencyId),
        eq(userProductPermissionsTable.productId, productId),
      ),
    );

  for (const override of overrides) {
    if (override.granted) {
      effective.add(override.permissionKey);
    } else {
      // Deny always wins
      effective.delete(override.permissionKey);
    }
  }

  return effective;
}

/**
 * Check if a user has a specific product permission.
 */
export async function hasProductPermission(
  userId: number,
  agencyId: number,
  productSlug: string,
  permissionKey: string,
): Promise<boolean> {
  const perms = await resolveEffectiveProductPermissions(userId, agencyId, productSlug);
  return perms.has(permissionKey);
}

/**
 * Resolves product access summary for a user across all their agencies.
 * Used by /api/auth/me to populate the productAccess field.
 */
export async function getUserProductAccess(
  userId: number,
  agencyIds: number[],
): Promise<
  Array<{
    productSlug: string;
    agencyId: number;
    permissions: string[];
    enabledModules: string[];
  }>
> {
  if (agencyIds.length === 0) return [];

  // Import here to avoid circular deps
  const { agencyProductModulesTable } = await import("@workspace/db");

  const results: Array<{
    productSlug: string;
    agencyId: number;
    permissions: string[];
    enabledModules: string[];
  }> = [];

  for (const agencyId of agencyIds) {
    // Get all active product assignments for this agency
    const assignments = await db
      .select({
        productSlug: productsTable.slug,
        agencyProductId: agencyProductsTable.id,
        isEnabled: agencyProductsTable.isEnabled,
        expiresAt: agencyProductsTable.expiresAt,
      })
      .from(agencyProductsTable)
      .innerJoin(productsTable, eq(agencyProductsTable.productId, productsTable.id))
      .where(eq(agencyProductsTable.agencyId, agencyId));

    for (const a of assignments) {
      if (!a.isEnabled) continue;
      if (a.expiresAt && a.expiresAt < new Date()) continue;

      // Resolve permissions
      const perms = await resolveEffectiveProductPermissions(userId, agencyId, a.productSlug);

      // Resolve enabled modules
      const moduleRows = await db
        .select({
          moduleSlug: agencyProductModulesTable.moduleSlug,
          isEnabled: agencyProductModulesTable.isEnabled,
        })
        .from(agencyProductModulesTable)
        .where(eq(agencyProductModulesTable.agencyProductId, a.agencyProductId));

      const enabledModules = moduleRows
        .filter((m) => m.isEnabled)
        .map((m) => m.moduleSlug);

      results.push({
        productSlug: a.productSlug,
        agencyId,
        permissions: [...perms],
        enabledModules,
      });
    }
  }

  return results;
}
