/**
 * requireProductAccess — generic product access middleware factory.
 *
 * Replaces per-product access checks (e.g. requirePOSAccess) with a
 * single, reusable factory that:
 *   1. Resolves agencyId from query (GET) or body (POST/PATCH/PUT/DELETE)
 *   2. Superadmins bypass all checks
 *   3. Verifies agency membership (accepted)
 *   4. Verifies product assignment (enabled + not expired)
 *   5. Resolves enabled modules from agency_product_modules
 *   6. Attaches req.productContext for downstream route handlers
 *
 * Usage:
 *   router.use(authMiddleware, requireAuth, requireProductAccess("pos"));
 *   router.get("/inventory", requireModuleEnabled("inventory"), handler);
 */

import type { Request, Response, NextFunction } from "express";
import {
  db,
  agencyMembersTable,
  agencyProductsTable,
  productsTable,
  agencyProductModulesTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";

// ── Extend Express Request ──────────────────────────────────────────────────────

export interface ProductContext {
  agencyId: number;
  productId: number;
  productSlug: string;
  featureRestrictions: Record<string, unknown>;
  enabledModules: string[];
}

declare global {
  namespace Express {
    interface Request {
      productContext?: ProductContext;
    }
  }
}

// ── Main middleware factory ──────────────────────────────────────────────────────

/**
 * Returns middleware that gates access to a specific product.
 * Attaches `req.productContext` on success.
 */
export function requireProductAccess(productSlug: string) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    // Resolve agencyId from query param (GET) or body (POST/PATCH/PUT/DELETE)
    const rawId =
      req.query["agencyId"] ??
      (req.body as Record<string, unknown>)?.["agencyId"];

    const agencyId = parseInt(String(rawId), 10);
    if (isNaN(agencyId)) {
      res.status(400).json({ error: "agencyId is required" });
      return;
    }

    // Superadmins bypass membership + product checks
    if (user.systemRole === "superadmin") {
      // Still resolve product info for downstream handlers
      const product = await resolveProduct(productSlug, agencyId);
      if (product) {
        req.productContext = product;
      } else {
        // Product may not be assigned but superadmin can still access — minimal context
        req.productContext = {
          agencyId,
          productId: 0,
          productSlug,
          featureRestrictions: {},
          enabledModules: [],
        };
      }
      next();
      return;
    }

    // 1. Verify agency membership
    const [membership] = await db
      .select({ id: agencyMembersTable.id })
      .from(agencyMembersTable)
      .where(
        and(
          eq(agencyMembersTable.agencyId, agencyId),
          eq(agencyMembersTable.userId, user.id),
          eq(agencyMembersTable.isAccepted, true),
        ),
      );

    if (!membership) {
      res.status(403).json({ error: "Access denied to this agency" });
      return;
    }

    // 2. Verify product assignment
    const product = await resolveProduct(productSlug, agencyId);
    if (!product) {
      res
        .status(403)
        .json({ error: `Product "${productSlug}" is not enabled for this agency` });
      return;
    }

    req.productContext = product;
    next();
  };
}

// ── Module-level middleware ──────────────────────────────────────────────────────

/**
 * Middleware that requires a specific module to be enabled within the current
 * product context. Must be used after requireProductAccess().
 */
export function requireModuleEnabled(moduleSlug: string) {
  return async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const ctx = _req.productContext;
    if (!ctx) {
      res.status(500).json({ error: "Product context missing — use requireProductAccess first" });
      return;
    }

    if (!ctx.enabledModules.includes(moduleSlug)) {
      res
        .status(403)
        .json({ error: `Module "${moduleSlug}" is not enabled for this agency` });
      return;
    }

    next();
  };
}

// ── Internal helpers ────────────────────────────────────────────────────────────

async function resolveProduct(
  productSlug: string,
  agencyId: number,
): Promise<ProductContext | null> {
  // Join products → agency_products to verify assignment
  const [row] = await db
    .select({
      productId: productsTable.id,
      agencyProductId: agencyProductsTable.id,
      isEnabled: agencyProductsTable.isEnabled,
      expiresAt: agencyProductsTable.expiresAt,
      featureRestrictions: agencyProductsTable.featureRestrictions,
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

  if (!row) return null;
  if (!row.isEnabled) return null;
  if (row.expiresAt && row.expiresAt < new Date()) return null;

  // Resolve enabled modules
  const moduleRows = await db
    .select({
      moduleSlug: agencyProductModulesTable.moduleSlug,
      isEnabled: agencyProductModulesTable.isEnabled,
    })
    .from(agencyProductModulesTable)
    .where(eq(agencyProductModulesTable.agencyProductId, row.agencyProductId));

  const enabledModules = moduleRows
    .filter((m) => m.isEnabled)
    .map((m) => m.moduleSlug);

  return {
    agencyId,
    productId: row.productId,
    productSlug,
    featureRestrictions: (row.featureRestrictions ?? {}) as Record<string, unknown>,
    enabledModules,
  };
}
