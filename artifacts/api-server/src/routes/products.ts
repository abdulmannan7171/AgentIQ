/**
 * Products routes — product catalog, assignments, permissions, and modules.
 *
 * User-facing:
 *   GET  /api/products                         — products available to current user
 *   GET  /api/products/:slug/permissions        — product permission declarations
 *   GET  /api/products/:slug/modules            — product module definitions
 *
 * Admin (superadmin only):
 *   GET    /api/admin/products
 *   POST   /api/admin/products
 *   PATCH  /api/admin/products/:id
 *   DELETE /api/admin/products/:id
 *
 * Product permissions (superadmin only):
 *   GET    /api/admin/products/:id/permissions
 *   POST   /api/admin/products/:id/permissions
 *   DELETE /api/admin/products/:id/permissions/:key
 *
 * Agency ↔ Product assignments (superadmin only):
 *   GET    /api/admin/agencies/:agencyId/products
 *   PUT    /api/admin/agencies/:agencyId/products/:productId
 *   DELETE /api/admin/agencies/:agencyId/products/:productId
 *
 * Agency product modules (superadmin only):
 *   GET    /api/admin/agencies/:agencyId/products/:productId/modules
 *   PATCH  /api/admin/agencies/:agencyId/products/:productId/modules/:moduleSlug
 *
 * Agency product settings (superadmin + agency admin):
 *   GET    /api/admin/agencies/:agencyId/products/:productId/settings
 *   PATCH  /api/admin/agencies/:agencyId/products/:productId/settings
 *
 * User product permissions (agency admin + superadmin):
 *   GET    /api/agencies/:agencyId/products/:productSlug/users/:userId/permissions
 *   PUT    /api/agencies/:agencyId/products/:productSlug/users/:userId/permissions
 */

import { Router, type IRouter } from "express";
import { eq, and, inArray, asc, ne, max } from "drizzle-orm";
import {
  db,
  productsTable,
  agencyProductsTable,
  agencyMembersTable,
  productPermissionsTable,
  agencyProductModulesTable,
  agencyProductSettingsTable,
  userProductPermissionsTable,
} from "@workspace/db";
import type { ProductModuleDefinition } from "@workspace/db";
import {
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
} from "../middlewares/authMiddleware.js";

const router: IRouter = Router();

// ─────────────────────────────────────────────────────────────────────────────
// USER-FACING
// ─────────────────────────────────────────────────────────────────────────────

// ── GET /api/products ─────────────────────────────────────────────────────────
router.get(
  "/products",
  authMiddleware,
  requireAuth,
  async (req, res): Promise<void> => {
    const user = req.user!;

    if (user.systemRole === "superadmin") {
      const all = await db
        .select()
        .from(productsTable)
        .where(eq(productsTable.isActive, true))
        .orderBy(asc(productsTable.sortOrder));
      res.json(all);
      return;
    }

    const memberships = await db
      .select({ agencyId: agencyMembersTable.agencyId })
      .from(agencyMembersTable)
      .where(
        and(
          eq(agencyMembersTable.userId, user.id),
          eq(agencyMembersTable.isAccepted, true),
        ),
      );

    if (memberships.length === 0) {
      res.json([]);
      return;
    }

    const agencyIds = memberships.map((m) => m.agencyId);

    const assignments = await db
      .selectDistinctOn([agencyProductsTable.productId], {
        productId: agencyProductsTable.productId,
      })
      .from(agencyProductsTable)
      .where(
        and(
          inArray(agencyProductsTable.agencyId, agencyIds),
          eq(agencyProductsTable.isEnabled, true),
        ),
      );

    if (assignments.length === 0) {
      res.json([]);
      return;
    }

    const productIds = assignments.map((a) => a.productId);

    const products = await db
      .select()
      .from(productsTable)
      .where(
        and(
          inArray(productsTable.id, productIds),
          eq(productsTable.isActive, true),
        ),
      )
      .orderBy(asc(productsTable.sortOrder));

    res.json(products);
  },
);

// ── GET /api/products/:slug/permissions ──────────────────────────────────────
router.get(
  "/products/:slug/permissions",
  authMiddleware,
  requireAuth,
  async (req, res): Promise<void> => {
    const slug = req.params["slug"] as string;

    const [product] = await db
      .select({ id: productsTable.id })
      .from(productsTable)
      .where(eq(productsTable.slug, slug));

    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    const perms = await db
      .select()
      .from(productPermissionsTable)
      .where(eq(productPermissionsTable.productId, product.id));

    res.json(perms);
  },
);

// ── GET /api/products/:slug/modules ──────────────────────────────────────────
router.get(
  "/products/:slug/modules",
  authMiddleware,
  requireAuth,
  async (req, res): Promise<void> => {
    const slug = req.params["slug"] as string;

    const [product] = await db
      .select({ id: productsTable.id, defaultModules: productsTable.defaultModules })
      .from(productsTable)
      .where(eq(productsTable.slug, slug));

    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    res.json(product.defaultModules);
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN — PRODUCT CATALOG CRUD
// ─────────────────────────────────────────────────────────────────────────────

router.get(
  "/admin/products",
  authMiddleware,
  requireAuth,
  async (_req, res): Promise<void> => {
    const products = await db
      .select()
      .from(productsTable)
      .orderBy(asc(productsTable.sortOrder));
    res.json(products);
  },
);

// ── GET /api/admin/products/:id ─────────────────────────────────────────────
router.get(
  "/admin/products/:id",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid product id" });
      return;
    }

    const [product] = await db
      .select()
      .from(productsTable)
      .where(eq(productsTable.id, id));

    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    // Include permission count and assignment count
    const [permRows, assignmentRows] = await Promise.all([
      db
        .select({ id: productPermissionsTable.id })
        .from(productPermissionsTable)
        .where(eq(productPermissionsTable.productId, id)),
      db
        .select({ id: agencyProductsTable.id })
        .from(agencyProductsTable)
        .where(eq(agencyProductsTable.productId, id)),
    ]);

    res.json({
      ...product,
      permissionCount: permRows.length,
      assignedAgencyCount: assignmentRows.length,
    });
  },
);

// ── GET /api/admin/products/next-sort-order ─────────────────────────────────
router.get(
  "/admin/products/next-sort-order",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (_req, res): Promise<void> => {
    const [result] = await db
      .select({ maxOrder: max(productsTable.sortOrder) })
      .from(productsTable);
    const nextOrder = (result?.maxOrder ?? -1) + 1;
    res.json({ nextSortOrder: nextOrder });
  },
);

// ── GET /api/admin/products/check-slug?slug=xxx&excludeId=yyy ───────────────
router.get(
  "/admin/products/check-slug",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const slug = (req.query["slug"] as string || "").toLowerCase().replace(/\s+/g, "-");
    if (!slug) {
      res.status(400).json({ error: "slug query param is required" });
      return;
    }
    const excludeId = parseInt(req.query["excludeId"] as string);

    const conditions = [eq(productsTable.slug, slug)];
    if (!isNaN(excludeId)) {
      conditions.push(ne(productsTable.id, excludeId));
    }

    const [existing] = await db
      .select({ id: productsTable.id })
      .from(productsTable)
      .where(and(...conditions));

    res.json({ exists: !!existing });
  },
);

router.post(
  "/admin/products",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const body = req.body as Record<string, unknown>;
    const {
      slug, name, description, icon, color, modules, isActive, sortOrder,
      category, requiredProducts, defaultModules,
    } = body;

    if (!slug || typeof slug !== "string") {
      res.status(400).json({ error: "slug is required" });
      return;
    }
    if (!name || typeof name !== "string") {
      res.status(400).json({ error: "name is required" });
      return;
    }

    // Auto-compute sort order if not provided
    let finalSortOrder = typeof sortOrder === "number" ? sortOrder : -1;
    if (finalSortOrder < 0) {
      const [result] = await db
        .select({ maxOrder: max(productsTable.sortOrder) })
        .from(productsTable);
      finalSortOrder = (result?.maxOrder ?? -1) + 1;
    }

    try {
      const [product] = await db
        .insert(productsTable)
        .values({
          slug: (slug as string).toLowerCase().replace(/\s+/g, "-"),
          name: name as string,
          description: typeof description === "string" ? description : "",
          icon: typeof icon === "string" ? icon : "box",
          color: typeof color === "string" ? color : "#6366f1",
          category: typeof category === "string" ? category : "core",
          requiredProducts: Array.isArray(requiredProducts) ? (requiredProducts as string[]) : [],
          defaultModules: Array.isArray(defaultModules) ? (defaultModules as ProductModuleDefinition[]) : [],
          modules: Array.isArray(modules) ? (modules as string[]) : [],
          isActive: typeof isActive === "boolean" ? isActive : true,
          sortOrder: finalSortOrder,
        })
        .returning();
      res.status(201).json(product);
    } catch (e: unknown) {
      // Drizzle may wrap the pg error — check .code on the error itself or nested cause
      const err = e as { code?: string; message?: string; cause?: { code?: string } };
      if (err.code === "23505" || err.cause?.code === "23505" || (err.message && (err.message.includes("unique constraint") || err.message.includes("duplicate key") || err.message.includes("23505")))) {
        res.status(409).json({ error: "A product with that slug already exists" });
        return;
      }
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

router.patch(
  "/admin/products/:id",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid product id" });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const allowed = [
      "slug", "name", "description", "icon", "color", "modules", "isActive",
      "sortOrder", "category", "requiredProducts", "defaultModules",
    ] as const;
    const updates: Record<string, unknown> = {};
    for (const k of allowed) {
      if (k in body) updates[k] = body[k];
    }
    if ("slug" in updates && typeof updates["slug"] === "string") {
      updates["slug"] = (updates["slug"] as string).toLowerCase().replace(/\s+/g, "-");
    }
    updates["updatedAt"] = new Date();

    if (Object.keys(updates).length <= 1) {
      res.status(400).json({ error: "No fields to update" });
      return;
    }

    try {
      const [updated] = await db
        .update(productsTable)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .set(updates as any)
        .where(eq(productsTable.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: "Product not found" });
        return;
      }
      res.json(updated);
    } catch (e: unknown) {
      const err = e as { code?: string; message?: string; cause?: { code?: string } };
      if (err.code === "23505" || err.cause?.code === "23505" || (err.message && (err.message.includes("unique constraint") || err.message.includes("duplicate key") || err.message.includes("23505")))) {
        res.status(409).json({ error: "A product with that slug already exists" });
        return;
      }
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

router.delete(
  "/admin/products/:id",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid product id" });
      return;
    }
    await db.delete(productsTable).where(eq(productsTable.id, id));
    res.status(204).end();
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN — PRODUCT PERMISSION DECLARATIONS
// ─────────────────────────────────────────────────────────────────────────────

// ── GET /api/admin/products/:id/permissions ──────────────────────────────────
router.get(
  "/admin/products/:id/permissions",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const productId = parseInt(req.params["id"] as string);
    if (isNaN(productId)) {
      res.status(400).json({ error: "Invalid product id" });
      return;
    }

    const perms = await db
      .select()
      .from(productPermissionsTable)
      .where(eq(productPermissionsTable.productId, productId));

    res.json(perms);
  },
);

// ── POST /api/admin/products/:id/permissions ─────────────────────────────────
router.post(
  "/admin/products/:id/permissions",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const productId = parseInt(req.params["id"] as string);
    if (isNaN(productId)) {
      res.status(400).json({ error: "Invalid product id" });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const { permissionKey, name, description, category, isDefault } = body;

    if (!permissionKey || typeof permissionKey !== "string") {
      res.status(400).json({ error: "permissionKey is required" });
      return;
    }
    if (!name || typeof name !== "string") {
      res.status(400).json({ error: "name is required" });
      return;
    }

    try {
      const [perm] = await db
        .insert(productPermissionsTable)
        .values({
          productId,
          permissionKey: permissionKey as string,
          name: name as string,
          description: typeof description === "string" ? description : "",
          category: typeof category === "string" ? category : "general",
          isDefault: typeof isDefault === "boolean" ? isDefault : true,
        })
        .returning();
      res.status(201).json(perm);
    } catch (e: unknown) {
      const err = e as { code?: string; message?: string };
      if (err.code === "23505") {
        res.status(409).json({ error: "Permission key already exists for this product" });
        return;
      }
      res.status(500).json({ error: err.message ?? "Internal server error" });
    }
  },
);

// ── DELETE /api/admin/products/:id/permissions/:key ──────────────────────────
router.delete(
  "/admin/products/:id/permissions/:key",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const productId = parseInt(req.params["id"] as string);
    const key = req.params["key"] as string;
    if (isNaN(productId)) {
      res.status(400).json({ error: "Invalid product id" });
      return;
    }

    await db
      .delete(productPermissionsTable)
      .where(
        and(
          eq(productPermissionsTable.productId, productId),
          eq(productPermissionsTable.permissionKey, key),
        ),
      );

    res.status(204).end();
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN — AGENCY ↔ PRODUCT ASSIGNMENTS
// ─────────────────────────────────────────────────────────────────────────────

router.get(
  "/admin/agencies/:agencyId/products",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const agencyId = parseInt(req.params["agencyId"] as string);
    if (isNaN(agencyId)) {
      res.status(400).json({ error: "Invalid agency id" });
      return;
    }

    const [allProducts, assignments] = await Promise.all([
      db.select().from(productsTable).orderBy(asc(productsTable.sortOrder)),
      db
        .select()
        .from(agencyProductsTable)
        .where(eq(agencyProductsTable.agencyId, agencyId)),
    ]);

    const assignmentMap = new Map(assignments.map((a) => [a.productId, a]));

    const result = allProducts.map((p) => {
      const assignment = assignmentMap.get(p.id);
      return {
        ...p,
        assigned: !!assignment,
        isEnabled: assignment?.isEnabled ?? false,
        featureRestrictions: assignment?.featureRestrictions ?? {},
        config: assignment?.config ?? {},
        expiresAt: assignment?.expiresAt ?? null,
        assignmentId: assignment?.id ?? null,
      };
    });

    res.json(result);
  },
);

// ── PUT /api/admin/agencies/:agencyId/products/:productId ────────────────────
// Upserts assignment. On new assignment, auto-populates modules from defaults.
router.put(
  "/admin/agencies/:agencyId/products/:productId",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const agencyId = parseInt(req.params["agencyId"] as string);
    const productId = parseInt(req.params["productId"] as string);
    if (isNaN(agencyId) || isNaN(productId)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const isEnabled = body?.isEnabled !== false;
    const featureRestrictions = (body?.featureRestrictions as Record<string, unknown>) ?? {};
    const config = (body?.config as Record<string, unknown>) ?? {};
    const expiresAt = typeof body?.expiresAt === "string" ? new Date(body.expiresAt as string) : null;

    // Check if assignment already exists
    const [existing] = await db
      .select({ id: agencyProductsTable.id })
      .from(agencyProductsTable)
      .where(
        and(
          eq(agencyProductsTable.agencyId, agencyId),
          eq(agencyProductsTable.productId, productId),
        ),
      );

    const [row] = await db
      .insert(agencyProductsTable)
      .values({ agencyId, productId, isEnabled, featureRestrictions, config, expiresAt })
      .onConflictDoUpdate({
        target: [agencyProductsTable.agencyId, agencyProductsTable.productId],
        set: { isEnabled, featureRestrictions, config, expiresAt },
      })
      .returning();

    // On new assignment, auto-populate agency_product_modules from defaultModules
    if (!existing) {
      const [product] = await db
        .select({ defaultModules: productsTable.defaultModules })
        .from(productsTable)
        .where(eq(productsTable.id, productId));

      if (product && Array.isArray(product.defaultModules) && product.defaultModules.length > 0) {
        const moduleValues = (product.defaultModules as ProductModuleDefinition[]).map((m) => ({
          agencyProductId: row.id,
          moduleSlug: m.slug,
          isEnabled: m.isDefault,
        }));

        await db
          .insert(agencyProductModulesTable)
          .values(moduleValues)
          .onConflictDoNothing();
      }

      // Auto-create settings row
      await db
        .insert(agencyProductSettingsTable)
        .values({ agencyProductId: row.id })
        .onConflictDoNothing();
    }

    res.json(row);
  },
);

router.delete(
  "/admin/agencies/:agencyId/products/:productId",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const agencyId = parseInt(req.params["agencyId"] as string);
    const productId = parseInt(req.params["productId"] as string);
    if (isNaN(agencyId) || isNaN(productId)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }

    await db
      .delete(agencyProductsTable)
      .where(
        and(
          eq(agencyProductsTable.agencyId, agencyId),
          eq(agencyProductsTable.productId, productId),
        ),
      );

    res.status(204).end();
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN — AGENCY PRODUCT MODULES
// ─────────────────────────────────────────────────────────────────────────────

// ── GET /api/admin/agencies/:agencyId/products/:productId/modules ────────────
router.get(
  "/admin/agencies/:agencyId/products/:productId/modules",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const agencyId = parseInt(req.params["agencyId"] as string);
    const productId = parseInt(req.params["productId"] as string);
    if (isNaN(agencyId) || isNaN(productId)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }

    // Find the agency_products row
    const [assignment] = await db
      .select({ id: agencyProductsTable.id })
      .from(agencyProductsTable)
      .where(
        and(
          eq(agencyProductsTable.agencyId, agencyId),
          eq(agencyProductsTable.productId, productId),
        ),
      );

    if (!assignment) {
      res.status(404).json({ error: "Product not assigned to this agency" });
      return;
    }

    const modules = await db
      .select()
      .from(agencyProductModulesTable)
      .where(eq(agencyProductModulesTable.agencyProductId, assignment.id));

    res.json(modules);
  },
);

// ── PATCH /api/admin/agencies/:agencyId/products/:productId/modules/:moduleSlug
router.patch(
  "/admin/agencies/:agencyId/products/:productId/modules/:moduleSlug",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const agencyId = parseInt(req.params["agencyId"] as string);
    const productId = parseInt(req.params["productId"] as string);
    const moduleSlug = req.params["moduleSlug"] as string;
    if (isNaN(agencyId) || isNaN(productId)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }

    const [assignment] = await db
      .select({ id: agencyProductsTable.id })
      .from(agencyProductsTable)
      .where(
        and(
          eq(agencyProductsTable.agencyId, agencyId),
          eq(agencyProductsTable.productId, productId),
        ),
      );

    if (!assignment) {
      res.status(404).json({ error: "Product not assigned to this agency" });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const isEnabled = typeof body?.isEnabled === "boolean" ? body.isEnabled : true;
    const config = (body?.config as Record<string, unknown>) ?? {};

    const [row] = await db
      .insert(agencyProductModulesTable)
      .values({
        agencyProductId: assignment.id,
        moduleSlug,
        isEnabled,
        config,
      })
      .onConflictDoUpdate({
        target: [agencyProductModulesTable.agencyProductId, agencyProductModulesTable.moduleSlug],
        set: { isEnabled, config },
      })
      .returning();

    res.json(row);
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN — AGENCY PRODUCT SETTINGS
// ─────────────────────────────────────────────────────────────────────────────

// ── GET /api/admin/agencies/:agencyId/products/:productId/settings ───────────
router.get(
  "/admin/agencies/:agencyId/products/:productId/settings",
  authMiddleware,
  requireAuth,
  async (req, res): Promise<void> => {
    const agencyId = parseInt(req.params["agencyId"] as string);
    const productId = parseInt(req.params["productId"] as string);
    if (isNaN(agencyId) || isNaN(productId)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }

    const [assignment] = await db
      .select({ id: agencyProductsTable.id })
      .from(agencyProductsTable)
      .where(
        and(
          eq(agencyProductsTable.agencyId, agencyId),
          eq(agencyProductsTable.productId, productId),
        ),
      );

    if (!assignment) {
      res.status(404).json({ error: "Product not assigned to this agency" });
      return;
    }

    const [settings] = await db
      .select()
      .from(agencyProductSettingsTable)
      .where(eq(agencyProductSettingsTable.agencyProductId, assignment.id));

    res.json(settings ?? { settings: {}, updatedAt: null });
  },
);

// ── PATCH /api/admin/agencies/:agencyId/products/:productId/settings ─────────
router.patch(
  "/admin/agencies/:agencyId/products/:productId/settings",
  authMiddleware,
  requireAuth,
  async (req, res): Promise<void> => {
    const agencyId = parseInt(req.params["agencyId"] as string);
    const productId = parseInt(req.params["productId"] as string);
    if (isNaN(agencyId) || isNaN(productId)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }

    const user = req.user!;

    // Agency admin or superadmin can update settings
    if (user.systemRole !== "superadmin") {
      const [membership] = await db
        .select({ role: agencyMembersTable.role })
        .from(agencyMembersTable)
        .where(
          and(
            eq(agencyMembersTable.agencyId, agencyId),
            eq(agencyMembersTable.userId, user.id),
            eq(agencyMembersTable.isAccepted, true),
          ),
        );

      if (!membership || !["owner", "admin"].includes(membership.role)) {
        res.status(403).json({ error: "Agency admin access required" });
        return;
      }
    }

    const [assignment] = await db
      .select({ id: agencyProductsTable.id })
      .from(agencyProductsTable)
      .where(
        and(
          eq(agencyProductsTable.agencyId, agencyId),
          eq(agencyProductsTable.productId, productId),
        ),
      );

    if (!assignment) {
      res.status(404).json({ error: "Product not assigned to this agency" });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const settings = (body?.settings as Record<string, unknown>) ?? {};

    const [row] = await db
      .insert(agencyProductSettingsTable)
      .values({
        agencyProductId: assignment.id,
        settings,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [agencyProductSettingsTable.agencyProductId],
        set: { settings, updatedAt: new Date() },
      })
      .returning();

    res.json(row);
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// USER PRODUCT PERMISSIONS (agency admin + superadmin)
// ─────────────────────────────────────────────────────────────────────────────

// ── GET /api/agencies/:agencyId/products/:productSlug/users/:userId/permissions
router.get(
  "/agencies/:agencyId/products/:productSlug/users/:userId/permissions",
  authMiddleware,
  requireAuth,
  async (req, res): Promise<void> => {
    const agencyId = parseInt(req.params["agencyId"] as string);
    const userId = parseInt(req.params["userId"] as string);
    const productSlug = req.params["productSlug"] as string;
    if (isNaN(agencyId) || isNaN(userId)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }

    const user = req.user!;

    // Only superadmin or agency owner/admin can view
    if (user.systemRole !== "superadmin") {
      const [membership] = await db
        .select({ role: agencyMembersTable.role })
        .from(agencyMembersTable)
        .where(
          and(
            eq(agencyMembersTable.agencyId, agencyId),
            eq(agencyMembersTable.userId, user.id),
            eq(agencyMembersTable.isAccepted, true),
          ),
        );

      if (!membership || !["owner", "admin"].includes(membership.role)) {
        res.status(403).json({ error: "Agency admin access required" });
        return;
      }
    }

    // Resolve product ID
    const [product] = await db
      .select({ id: productsTable.id })
      .from(productsTable)
      .where(eq(productsTable.slug, productSlug));

    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    const overrides = await db
      .select()
      .from(userProductPermissionsTable)
      .where(
        and(
          eq(userProductPermissionsTable.userId, userId),
          eq(userProductPermissionsTable.agencyId, agencyId),
          eq(userProductPermissionsTable.productId, product.id),
        ),
      );

    res.json(overrides);
  },
);

// ── PUT /api/agencies/:agencyId/products/:productSlug/users/:userId/permissions
// Body: { permissions: [{ permissionKey: string, granted: boolean }] }
router.put(
  "/agencies/:agencyId/products/:productSlug/users/:userId/permissions",
  authMiddleware,
  requireAuth,
  async (req, res): Promise<void> => {
    const agencyId = parseInt(req.params["agencyId"] as string);
    const userId = parseInt(req.params["userId"] as string);
    const productSlug = req.params["productSlug"] as string;
    if (isNaN(agencyId) || isNaN(userId)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }

    const user = req.user!;

    // Only superadmin or agency owner/admin can set
    if (user.systemRole !== "superadmin") {
      const [membership] = await db
        .select({ role: agencyMembersTable.role })
        .from(agencyMembersTable)
        .where(
          and(
            eq(agencyMembersTable.agencyId, agencyId),
            eq(agencyMembersTable.userId, user.id),
            eq(agencyMembersTable.isAccepted, true),
          ),
        );

      if (!membership || !["owner", "admin"].includes(membership.role)) {
        res.status(403).json({ error: "Agency admin access required" });
        return;
      }
    }

    const [product] = await db
      .select({ id: productsTable.id })
      .from(productsTable)
      .where(eq(productsTable.slug, productSlug));

    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const permissions = body?.permissions as Array<{ permissionKey: string; granted: boolean }>;

    if (!Array.isArray(permissions)) {
      res.status(400).json({ error: "permissions array is required" });
      return;
    }

    // Delete existing overrides for this user/agency/product and replace
    await db
      .delete(userProductPermissionsTable)
      .where(
        and(
          eq(userProductPermissionsTable.userId, userId),
          eq(userProductPermissionsTable.agencyId, agencyId),
          eq(userProductPermissionsTable.productId, product.id),
        ),
      );

    if (permissions.length > 0) {
      const values = permissions.map((p) => ({
        userId,
        agencyId,
        productId: product.id,
        permissionKey: p.permissionKey,
        granted: p.granted,
      }));

      await db.insert(userProductPermissionsTable).values(values);
    }

    // Return the new state
    const updated = await db
      .select()
      .from(userProductPermissionsTable)
      .where(
        and(
          eq(userProductPermissionsTable.userId, userId),
          eq(userProductPermissionsTable.agencyId, agencyId),
          eq(userProductPermissionsTable.productId, product.id),
        ),
      );

    res.json(updated);
  },
);

export default router;
