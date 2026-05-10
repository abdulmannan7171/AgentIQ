/**
 * Agency Root Management routes — SuperAdmin only.
 *
 * These endpoints let superadmins configure an agency's access limits,
 * subscription, security settings, and product assignments.
 */

import { Router, type IRouter } from "express";
import {
  db,
  agenciesTable,
  agencyMembersTable,
  accountsTable,
  accountMembersTable,
  agencyProductsTable,
  productsTable,
} from "@workspace/db";
import { eq, count, sum, and } from "drizzle-orm";
import { authMiddleware, requireAuth, requireSuperAdmin } from "../middlewares/authMiddleware.js";

const router: IRouter = Router();

// ── GET /admin/agencies/:agencyId/management ─────────────────────────────────
// Full agency record including limits, subscription, and security config.
router.get("/admin/agencies/:agencyId/management", authMiddleware, requireAuth, requireSuperAdmin, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params.agencyId), 10);
  if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agencyId" }); return; }

  const [agency] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, agencyId));
  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }

  // Current usage counts
  const [{ value: memberCount }] = await db
    .select({ value: count() })
    .from(agencyMembersTable)
    .where(eq(agencyMembersTable.agencyId, agencyId));

  const [{ value: accountCount }] = await db
    .select({ value: count() })
    .from(accountsTable)
    .where(eq(accountsTable.agencyId, agencyId));

  const [{ value: productCount }] = await db
    .select({ value: count() })
    .from(agencyProductsTable)
    .where(eq(agencyProductsTable.agencyId, agencyId));

  res.json({
    ...agency,
    usage: {
      members: memberCount,
      accounts: accountCount,
      products: productCount,
    },
  });
});

// ── PATCH /admin/agencies/:agencyId/limits ───────────────────────────────────
router.patch("/admin/agencies/:agencyId/limits", authMiddleware, requireAuth, requireSuperAdmin, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params.agencyId), 10);
  if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agencyId" }); return; }

  const { maxAccounts, maxMembers, maxAccountMembers } = req.body as {
    maxAccounts?: number | null;
    maxMembers?: number | null;
    maxAccountMembers?: number | null;
  };

  const updates: Record<string, unknown> = {};
  if (maxAccounts !== undefined) updates.maxAccounts = maxAccounts;
  if (maxMembers !== undefined) updates.maxMembers = maxMembers;
  if (maxAccountMembers !== undefined) updates.maxAccountMembers = maxAccountMembers;

  if (!Object.keys(updates).length) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  const [updated] = await db
    .update(agenciesTable)
    .set(updates as any)
    .where(eq(agenciesTable.id, agencyId))
    .returning();

  if (!updated) { res.status(404).json({ error: "Agency not found" }); return; }
  res.json(updated);
});

// ── PATCH /admin/agencies/:agencyId/subscription ─────────────────────────────
router.patch("/admin/agencies/:agencyId/subscription", authMiddleware, requireAuth, requireSuperAdmin, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params.agencyId), 10);
  if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agencyId" }); return; }

  const { subscriptionTier, subscriptionStatus, trialEndsAt } = req.body as {
    subscriptionTier?: string;
    subscriptionStatus?: string;
    trialEndsAt?: string | null;
  };

  const validTiers = ["free", "starter", "pro", "enterprise"];
  const validStatuses = ["active", "past_due", "cancelled", "trial"];

  if (subscriptionTier && !validTiers.includes(subscriptionTier)) {
    res.status(400).json({ error: `Invalid tier. Must be one of: ${validTiers.join(", ")}` });
    return;
  }
  if (subscriptionStatus && !validStatuses.includes(subscriptionStatus)) {
    res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(", ")}` });
    return;
  }

  const updates: Record<string, unknown> = {};
  if (subscriptionTier !== undefined) updates.subscriptionTier = subscriptionTier;
  if (subscriptionStatus !== undefined) updates.subscriptionStatus = subscriptionStatus;
  if (trialEndsAt !== undefined) updates.trialEndsAt = trialEndsAt ? new Date(trialEndsAt) : null;

  if (!Object.keys(updates).length) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  const [updated] = await db
    .update(agenciesTable)
    .set(updates as any)
    .where(eq(agenciesTable.id, agencyId))
    .returning();

  if (!updated) { res.status(404).json({ error: "Agency not found" }); return; }
  res.json(updated);
});

// ── PATCH /admin/agencies/:agencyId/security ─────────────────────────────────
router.patch("/admin/agencies/:agencyId/security", authMiddleware, requireAuth, requireSuperAdmin, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params.agencyId), 10);
  if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agencyId" }); return; }

  const { securityConfig } = req.body as { securityConfig?: Record<string, unknown> };
  if (!securityConfig || typeof securityConfig !== "object") {
    res.status(400).json({ error: "securityConfig object is required" });
    return;
  }

  const [updated] = await db
    .update(agenciesTable)
    .set({ securityConfig })
    .where(eq(agenciesTable.id, agencyId))
    .returning();

  if (!updated) { res.status(404).json({ error: "Agency not found" }); return; }
  res.json(updated);
});

// ── GET /admin/agencies/:agencyId/stats ──────────────────────────────────────
router.get("/admin/agencies/:agencyId/stats", authMiddleware, requireAuth, requireSuperAdmin, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params.agencyId), 10);
  if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agencyId" }); return; }

  const [agency] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, agencyId));
  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }

  const [{ value: accountCount }] = await db
    .select({ value: count() })
    .from(accountsTable)
    .where(eq(accountsTable.agencyId, agencyId));

  const [{ value: memberCount }] = await db
    .select({ value: count() })
    .from(agencyMembersTable)
    .where(eq(agencyMembersTable.agencyId, agencyId));

  const [{ value: productCount }] = await db
    .select({ value: count() })
    .from(agencyProductsTable)
    .where(eq(agencyProductsTable.agencyId, agencyId));

  const [mrrResult] = await db
    .select({ total: sum(accountsTable.mrr) })
    .from(accountsTable)
    .where(eq(accountsTable.agencyId, agencyId));

  res.json({
    accountCount,
    memberCount,
    productCount,
    totalMrr: Number(mrrResult?.total ?? 0),
  });
});

// ── GET /admin/agencies/:agencyId/products ───────────────────────────────────
// List all products with assignment status for this agency.
router.get("/admin/agencies/:agencyId/products", authMiddleware, requireAuth, requireSuperAdmin, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params.agencyId), 10);
  if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agencyId" }); return; }

  try {
    // Get all products
    const allProducts = await db.select().from(productsTable).orderBy(productsTable.sortOrder);

    // Get agency's assigned products
    const assignments = await db
      .select()
      .from(agencyProductsTable)
      .where(eq(agencyProductsTable.agencyId, agencyId));

    const assignmentMap = new Map(assignments.map((a) => [a.productId, a]));

    const result = allProducts.map((product) => {
      const assignment = assignmentMap.get(product.id);
      return {
        ...product,
        isAssigned: !!assignment,
        isEnabled: assignment?.isEnabled ?? false,
        featureRestrictions: assignment?.featureRestrictions ?? {},
        expiresAt: assignment?.expiresAt ?? null,
        assignmentId: assignment?.id ?? null,
      };
    });

    res.json(result);
  } catch (err: unknown) {
    console.error("[agency-management] Error loading products:", err);
    res.status(500).json({ error: "Failed to load products" });
  }
});

// ── PUT /admin/agencies/:agencyId/products/:productId ────────────────────────
// Assign or update a product for an agency (with feature restrictions).
router.put("/admin/agencies/:agencyId/products/:productId", authMiddleware, requireAuth, requireSuperAdmin, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params.agencyId), 10);
  const productId = parseInt(String(req.params.productId), 10);
  if (isNaN(agencyId) || isNaN(productId)) {
    res.status(400).json({ error: "Invalid agencyId or productId" });
    return;
  }

  const { isEnabled, featureRestrictions, expiresAt } = req.body as {
    isEnabled?: boolean;
    featureRestrictions?: Record<string, unknown>;
    expiresAt?: string | null;
  };

  // Check if assignment already exists
  const [existing] = await db
    .select()
    .from(agencyProductsTable)
    .where(
      and(
        eq(agencyProductsTable.agencyId, agencyId),
        eq(agencyProductsTable.productId, productId),
      ),
    );

  if (existing) {
    // Update existing assignment
    const updates: Record<string, unknown> = {};
    if (isEnabled !== undefined) updates.isEnabled = isEnabled;
    if (featureRestrictions !== undefined) updates.featureRestrictions = featureRestrictions;
    if (expiresAt !== undefined) updates.expiresAt = expiresAt ? new Date(expiresAt) : null;

    const [updated] = await db
      .update(agencyProductsTable)
      .set(updates as any)
      .where(eq(agencyProductsTable.id, existing.id))
      .returning();

    res.json(updated);
  } else {
    // Create new assignment
    const [created] = await db
      .insert(agencyProductsTable)
      .values({
        agencyId,
        productId,
        isEnabled: isEnabled ?? true,
        featureRestrictions: featureRestrictions ?? {},
        expiresAt: expiresAt ? new Date(expiresAt) : undefined,
      })
      .returning();

    res.status(201).json(created);
  }
});

export default router;
