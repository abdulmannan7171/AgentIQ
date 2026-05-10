import { Router, type IRouter } from "express";
import { db, agenciesTable, agencyMembersTable, usersTable } from "@workspace/db";
import { eq, inArray, and } from "drizzle-orm";
import { authMiddleware, requireAuth } from "../middlewares/authMiddleware.js";
import { enforceAgencyMemberLimit, AccessLimitError } from "../lib/accessLimits.js";

const router: IRouter = Router();

router.get("/admin/agencies", authMiddleware, async (req, res): Promise<void> => {
  const user = req.user;

  // null = AUTH_BYPASS mode (dev) or superadmin → return all agencies
  if (!user || user.systemRole === "superadmin") {
    const agencies = await db.select().from(agenciesTable).orderBy(agenciesTable.createdAt);
    res.json(agencies);
    return;
  }

  // Regular users (agency owner/admin/manager/viewer): return only agencies they belong to
  const memberships = await db
    .select({ agencyId: agencyMembersTable.agencyId })
    .from(agencyMembersTable)
    .where(eq(agencyMembersTable.userId, user.id));

  if (memberships.length === 0) {
    res.json([]);
    return;
  }

  const agencyIds = memberships.map((m) => m.agencyId);
  const agencies = await db
    .select()
    .from(agenciesTable)
    .where(inArray(agenciesTable.id, agencyIds))
    .orderBy(agenciesTable.createdAt);
  res.json(agencies);
});

router.post("/admin/agencies", async (req, res): Promise<void> => {
  const { name, slug, ownerName, ownerEmail, plan } = req.body as Record<string, string>;
  if (!name || !slug || !ownerName || !ownerEmail) {
    res.status(400).json({ error: "name, slug, ownerName, ownerEmail are required" });
    return;
  }
  try {
    const [agency] = await db.insert(agenciesTable).values({
      name, slug: slug.toLowerCase().replace(/\s+/g, "-"),
      ownerName, ownerEmail, plan: plan ?? "starter",
    }).returning();
    res.status(201).json(agency);
  } catch (e: any) {
    if (e.code === "23505") { res.status(409).json({ error: "Slug already exists" }); return; }
    res.status(500).json({ error: e.message });
  }
});

router.get("/admin/agencies/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [agency] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, id));
  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }
  res.json(agency);
});

router.patch("/admin/agencies/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const allowed = ["name", "slug", "ownerName", "ownerEmail", "plan", "status", "logoUrl", "brandColor", "customDomain", "businessName"];
  const updates: Record<string, unknown> = {};
  for (const k of allowed) { if (k in req.body) updates[k] = req.body[k]; }
  if (!Object.keys(updates).length) { res.status(400).json({ error: "No fields to update" }); return; }
  const [updated] = await db.update(agenciesTable).set(updates as any).where(eq(agenciesTable.id, id)).returning();
  if (!updated) { res.status(404).json({ error: "Agency not found" }); return; }
  res.json(updated);
});

router.delete("/admin/agencies/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(agenciesTable).where(eq(agenciesTable.id, id));
  res.status(204).end();
});

// ── Agency Member Management ──────────────────────────────────────────────────
// Accessible to superadmin OR the agency's own owner/admin.

async function canManageAgency(userId: number, agencyId: number): Promise<boolean> {
  const [m] = await db
    .select({ role: agencyMembersTable.role })
    .from(agencyMembersTable)
    .where(and(eq(agencyMembersTable.userId, userId), eq(agencyMembersTable.agencyId, agencyId)));
  return !!m && (m.role === "owner" || m.role === "admin");
}

// GET /admin/agencies/:id/members
router.get("/admin/agencies/:id/members", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params["id"] ?? ""), 10);
  if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agency id" }); return; }

  const user = req.user!;
  if (user.systemRole !== "superadmin") {
    const allowed = await canManageAgency(user.id, agencyId);
    if (!allowed) { res.status(403).json({ error: "Agency owner or admin access required" }); return; }
  }

  const [agency] = await db.select({ name: agenciesTable.name }).from(agenciesTable).where(eq(agenciesTable.id, agencyId));
  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }

  const members = await db
    .select({
      membershipId: agencyMembersTable.id,
      userId: agencyMembersTable.userId,
      role: agencyMembersTable.role,
      permissions: agencyMembersTable.permissions,
      isAccepted: agencyMembersTable.isAccepted,
      createdAt: agencyMembersTable.createdAt,
      email: usersTable.email,
      firstName: usersTable.firstName,
      lastName: usersTable.lastName,
      status: usersTable.status,
      lastLoginAt: usersTable.lastLoginAt,
    })
    .from(agencyMembersTable)
    .leftJoin(usersTable, eq(agencyMembersTable.userId, usersTable.id))
    .where(eq(agencyMembersTable.agencyId, agencyId));

  res.json({ agencyId, agencyName: agency.name, members });
});

// POST /admin/agencies/:id/members — add an existing platform user to the agency
router.post("/admin/agencies/:id/members", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params["id"] ?? ""), 10);
  if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agency id" }); return; }

  const user = req.user!;
  if (user.systemRole !== "superadmin") {
    const allowed = await canManageAgency(user.id, agencyId);
    if (!allowed) { res.status(403).json({ error: "Agency owner or admin access required" }); return; }
  }

  const { email, role } = req.body as { email?: string; role?: string };
  if (!email || !role) { res.status(400).json({ error: "email and role are required" }); return; }
  const validRoles = ["owner", "admin", "manager", "viewer"];
  if (!validRoles.includes(role)) { res.status(400).json({ error: "Invalid role" }); return; }

  // Enforce agency member limit
  try {
    await enforceAgencyMemberLimit(agencyId);
  } catch (e) {
    if (e instanceof AccessLimitError) {
      res.status(403).json({ error: e.message });
      return;
    }
    throw e;
  }

  const [target] = await db
    .select({ id: usersTable.id, email: usersTable.email, firstName: usersTable.firstName, lastName: usersTable.lastName })
    .from(usersTable)
    .where(eq(usersTable.email, email.toLowerCase()));
  if (!target) {
    res.status(404).json({ error: "No user found with that email address." });
    return;
  }

  const [row] = await db
    .insert(agencyMembersTable)
    .values({
      agencyId,
      userId: target.id,
      role: role as "owner" | "admin" | "manager" | "viewer",
      permissions: {},
      invitedByUserId: user.id,
      inviteEmail: email.toLowerCase(),
      isAccepted: true,
      acceptedAt: new Date(),
    })
    .onConflictDoNothing()
    .returning();

  if (!row) { res.status(409).json({ error: "User is already a member of this agency" }); return; }

  res.status(201).json({ ...row, email: target.email, firstName: target.firstName, lastName: target.lastName });
});

// PATCH /admin/agencies/:id/members/:membershipId — update role
router.patch("/admin/agencies/:id/members/:membershipId", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params["id"] ?? ""), 10);
  const membershipId = parseInt(String(req.params["membershipId"] ?? ""), 10);
  if (isNaN(agencyId) || isNaN(membershipId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const user = req.user!;
  if (user.systemRole !== "superadmin") {
    const allowed = await canManageAgency(user.id, agencyId);
    if (!allowed) { res.status(403).json({ error: "Agency owner or admin access required" }); return; }
  }

  const { role } = req.body as { role?: string };
  if (!role) { res.status(400).json({ error: "role is required" }); return; }
  const validRoles = ["owner", "admin", "manager", "viewer"];
  if (!validRoles.includes(role)) { res.status(400).json({ error: "Invalid role" }); return; }

  const [existing] = await db
    .select()
    .from(agencyMembersTable)
    .where(and(eq(agencyMembersTable.id, membershipId), eq(agencyMembersTable.agencyId, agencyId)));
  if (!existing) { res.status(404).json({ error: "Membership not found" }); return; }

  const [updated] = await db
    .update(agencyMembersTable)
    .set({ role: role as "owner" | "admin" | "manager" | "viewer" })
    .where(eq(agencyMembersTable.id, membershipId))
    .returning();

  res.json(updated);
});

// DELETE /admin/agencies/:id/members/:membershipId — remove member from agency
router.delete("/admin/agencies/:id/members/:membershipId", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params["id"] ?? ""), 10);
  const membershipId = parseInt(String(req.params["membershipId"] ?? ""), 10);
  if (isNaN(agencyId) || isNaN(membershipId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const user = req.user!;
  if (user.systemRole !== "superadmin") {
    const allowed = await canManageAgency(user.id, agencyId);
    if (!allowed) { res.status(403).json({ error: "Agency owner or admin access required" }); return; }
  }

  const [existing] = await db
    .select()
    .from(agencyMembersTable)
    .where(and(eq(agencyMembersTable.id, membershipId), eq(agencyMembersTable.agencyId, agencyId)));
  if (!existing) { res.status(404).json({ error: "Membership not found" }); return; }

  await db.delete(agencyMembersTable).where(eq(agencyMembersTable.id, membershipId));
  res.json({ ok: true });
});

export default router;
