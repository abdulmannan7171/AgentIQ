/**
 * Admin user management routes — /api/admin/users/*
 *
 * All routes require superadmin role.
 *
 * GET    /api/admin/users              — list all users (paginated)
 * POST   /api/admin/users              — create user (with optional temp password + agency assignment)
 * GET    /api/admin/users/:id          — get single user
 * PATCH  /api/admin/users/:id          — update user (role/status/name)
 * DELETE /api/admin/users/:id          — deactivate user (sets status=inactive)
 */

import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { eq, ilike, or, desc, count } from "drizzle-orm";
import {
  db,
  usersTable,
  agencyMembersTable,
  accountMembersTable,
  userSessionsTable,
  agenciesTable,
  accountsTable,
} from "@workspace/db";
import {
  createUserBodySchema,
  updateUserBodySchema,
  addAgencyMembershipBodySchema,
  updateAgencyMembershipBodySchema,
  addAccountMembershipBodySchema,
  updateAccountMembershipBodySchema,
} from "@workspace/api-zod";
import { writeAuditLog, buildMutationAudit } from "../lib/auth/audit.js";
import { authMiddleware, requireAuth, requireSuperAdmin } from "../middlewares/authMiddleware.js";
import { sendWelcomeEmail } from "../lib/email.js";

const router: IRouter = Router();

function getClientIp(req: Parameters<typeof authMiddleware>[0]): string {
  return (
    (req.headers["x-forwarded-for"] as string | undefined)?.split(",")[0]?.trim() ??
    req.ip ??
    "unknown"
  );
}

// ── GET /admin/users ──────────────────────────────────────────────────────────
router.get(
  "/admin/users",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const search = typeof req.query["search"] === "string" ? req.query["search"] : undefined;
    const page = Math.max(1, parseInt(String(req.query["page"] ?? "1"), 10));
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query["limit"] ?? "50"), 10)));
    const offset = (page - 1) * limit;

    const query = db
      .select({
        id: usersTable.id,
        email: usersTable.email,
        firstName: usersTable.firstName,
        lastName: usersTable.lastName,
        systemRole: usersTable.systemRole,
        status: usersTable.status,
        isTemporaryPassword: usersTable.isTemporaryPassword,
        lastLoginAt: usersTable.lastLoginAt,
        createdAt: usersTable.createdAt,
      })
      .from(usersTable)
      .orderBy(desc(usersTable.createdAt))
      .limit(limit)
      .offset(offset);

    if (search) {
      query.where(
        or(
          ilike(usersTable.email, `%${search}%`),
          ilike(usersTable.firstName, `%${search}%`),
          ilike(usersTable.lastName, `%${search}%`),
        ),
      );
    }

    const users = await query;
    res.json({ users, page, limit });
  },
);

// ── POST /admin/users ─────────────────────────────────────────────────────────
router.post(
  "/admin/users",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }

    const parsed = createUserBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
      return;
    }
    const { email, firstName, lastName, systemRole, temporaryPassword, agencyId, agencyRole, accountId, accountRole, accountAssignments } = parsed.data;

    const [existing] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.email, email.toLowerCase()));

    if (existing) {
      res.status(409).json({ error: "Email already registered" });
      return;
    }

    // Generate a temporary password if not supplied
    const rawPassword = temporaryPassword ?? randomBytes(8).toString("hex");
    const passwordHash = await bcrypt.hash(rawPassword, 12);

    const [user] = await db
      .insert(usersTable)
      .values({
        email: email.toLowerCase(),
        passwordHash,
        firstName,
        lastName,
        systemRole: systemRole ?? "user",
        status: "active",
        isTemporaryPassword: true,
      })
      .returning();

    if (!user) {
      res.status(500).json({ error: "Failed to create user" });
      return;
    }

    // Optionally add to agency
    if (agencyId && agencyRole) {
      await db.insert(agencyMembersTable).values({
        agencyId,
        userId: user.id,
        role: agencyRole,
        invitedByUserId: req.user.id,
        inviteEmail: email.toLowerCase(),
        isAccepted: true,
        acceptedAt: new Date(),
      }).onConflictDoNothing();
    }

    // Add to accounts — prefer the array; fall back to legacy single fields
    const resolvedAssignments = accountAssignments?.length
      ? accountAssignments
      : accountId && accountRole
        ? [{ accountId, accountRole, permissionOverrides: undefined, visiblePipelineIds: undefined, visibleContactTags: undefined }]
        : [];
    for (const assignment of resolvedAssignments) {
      await db.insert(accountMembersTable).values({
        accountId: assignment.accountId,
        userId: user.id,
        role: assignment.accountRole,
        permissions: assignment.permissionOverrides ?? {},
        visiblePipelineIds: assignment.visiblePipelineIds ?? null,
        visibleContactTags: assignment.visibleContactTags ?? null,
        invitedByUserId: req.user.id,
        inviteEmail: email.toLowerCase(),
        isAccepted: true,
        acceptedAt: new Date(),
      }).onConflictDoNothing();
    }

    writeAuditLog(buildMutationAudit({
      userId: req.user.id,
      action: "admin.user.create",
      entityType: "user",
      entityId: user.id,
      after: { id: user.id, email: user.email, systemRole, agencyId, agencyRole, accountAssignments: resolvedAssignments },
      ipAddress: getClientIp(req),
      userAgent: req.headers["user-agent"],
    }));

    // Send welcome email — fire-and-forget so a delivery failure never blocks the API response.
    const inviterName = req.user.firstName
      ? `${req.user.firstName}${req.user.lastName ? " " + req.user.lastName : ""}`
      : undefined;
    sendWelcomeEmail({
      to: user.email,
      firstName: user.firstName ?? user.email,
      temporaryPassword: rawPassword,
      context: {
        type: "admin",
        role: user.systemRole,
        invitedBy: inviterName,
      },
    }).catch((err) => console.error("[welcome-email] Failed to send to", user.email, err));

    res.status(201).json({
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      systemRole: user.systemRole,
      isTemporaryPassword: true,
      temporaryPassword: rawPassword, // Only shown once — also emailed
    });
  },
);

// ── GET /admin/users/:id ──────────────────────────────────────────────────────
router.get(
  "/admin/users/:id",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const id = parseInt(String(req.params["id"] ?? ""), 10);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid user id" }); return; }

    const [user] = await db
      .select({
        id: usersTable.id,
        email: usersTable.email,
        firstName: usersTable.firstName,
        lastName: usersTable.lastName,
        systemRole: usersTable.systemRole,
        status: usersTable.status,
        isTemporaryPassword: usersTable.isTemporaryPassword,
        phone: usersTable.phone,
        lastLoginAt: usersTable.lastLoginAt,
        createdAt: usersTable.createdAt,
        updatedAt: usersTable.updatedAt,
      })
      .from(usersTable)
      .where(eq(usersTable.id, id));

    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const [agencyMemberships, accountMemberships] = await Promise.all([
      db.select().from(agencyMembersTable).where(eq(agencyMembersTable.userId, id)),
      db.select().from(accountMembersTable).where(eq(accountMembersTable.userId, id)),
    ]);

    res.json({ user, agencyMemberships, accountMemberships });
  },
);

// ── PATCH /admin/users/:id ────────────────────────────────────────────────────
router.patch(
  "/admin/users/:id",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }

    const id = parseInt(String(req.params["id"] ?? ""), 10);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid user id" }); return; }

    const parsed = updateUserBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
      return;
    }

    const [existing] = await db.select().from(usersTable).where(eq(usersTable.id, id));
    if (!existing) { res.status(404).json({ error: "User not found" }); return; }

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (parsed.data.firstName !== undefined) updates["firstName"] = parsed.data.firstName;
    if (parsed.data.lastName !== undefined) updates["lastName"] = parsed.data.lastName;
    if (parsed.data.systemRole !== undefined) updates["systemRole"] = parsed.data.systemRole;
    if (parsed.data.status !== undefined) updates["status"] = parsed.data.status;

    const [updated] = await db
      .update(usersTable)
      .set(updates)
      .where(eq(usersTable.id, id))
      .returning();

    writeAuditLog(buildMutationAudit({
      userId: req.user.id,
      action: "admin.user.update",
      entityType: "user",
      entityId: id,
      before: { systemRole: existing.systemRole, status: existing.status },
      after: updates,
      ipAddress: getClientIp(req),
    }));

    res.json(updated);
  },
);

// ── DELETE /admin/users/:id ───────────────────────────────────────────────────
router.delete(
  "/admin/users/:id",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }

    const id = parseInt(String(req.params["id"] ?? ""), 10);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid user id" }); return; }

    if (id === req.user.id) {
      res.status(400).json({ error: "Cannot deactivate your own account" });
      return;
    }

    const [existing] = await db.select({ id: usersTable.id, status: usersTable.status })
      .from(usersTable).where(eq(usersTable.id, id));
    if (!existing) { res.status(404).json({ error: "User not found" }); return; }

    await db.update(usersTable)
      .set({ status: "inactive", updatedAt: new Date() })
      .where(eq(usersTable.id, id));

    writeAuditLog(buildMutationAudit({
      userId: req.user.id,
      action: "admin.user.deactivate",
      entityType: "user",
      entityId: id,
      ipAddress: getClientIp(req),
    }));

    res.json({ ok: true });
  },
);

// ── GET /admin/users/stats ────────────────────────────────────────────────────
router.get(
  "/admin/users/stats",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (_req, res): Promise<void> => {
    const [totalRow] = await db.select({ count: count() }).from(usersTable);
    const [activeRow] = await db
      .select({ count: count() })
      .from(usersTable)
      .where(eq(usersTable.status, "active"));
    const [superadminRow] = await db
      .select({ count: count() })
      .from(usersTable)
      .where(eq(usersTable.systemRole, "superadmin"));
    const [pendingRow] = await db
      .select({ count: count() })
      .from(agencyMembersTable)
      .where(eq(agencyMembersTable.isAccepted, false));

    res.json({
      totalUsers: totalRow?.count ?? 0,
      activeUsers: activeRow?.count ?? 0,
      superadmins: superadminRow?.count ?? 0,
      pendingInvites: pendingRow?.count ?? 0,
    });
  },
);

// ── POST /admin/users/:id/revoke-sessions ─────────────────────────────────────
router.post(
  "/admin/users/:id/revoke-sessions",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const id = parseInt(String(req.params["id"] ?? ""), 10);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid user id" }); return; }

    await db
      .update(userSessionsTable)
      .set({ isRevoked: true })
      .where(eq(userSessionsTable.userId, id));

    writeAuditLog(buildMutationAudit({
      userId: req.user.id,
      action: "admin.user.revoke_sessions",
      entityType: "session",
      entityId: id,
      ipAddress: getClientIp(req),
    }));

    res.json({ ok: true });
  },
);

// ── GET /admin/users/:id/memberships ─────────────────────────────────────────
// Returns agency + account memberships enriched with names
router.get(
  "/admin/users/:id/memberships",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const id = parseInt(String(req.params["id"] ?? ""), 10);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid user id" }); return; }

    const [agencyMemberships, accountMemberships] = await Promise.all([
      db
        .select({
          id: agencyMembersTable.id,
          agencyId: agencyMembersTable.agencyId,
          agencyName: agenciesTable.name,
          role: agencyMembersTable.role,
          permissions: agencyMembersTable.permissions,
          isAccepted: agencyMembersTable.isAccepted,
          createdAt: agencyMembersTable.createdAt,
        })
        .from(agencyMembersTable)
        .leftJoin(agenciesTable, eq(agencyMembersTable.agencyId, agenciesTable.id))
        .where(eq(agencyMembersTable.userId, id)),
      db
        .select({
          id: accountMembersTable.id,
          accountId: accountMembersTable.accountId,
          accountName: accountsTable.name,
          agencyId: accountsTable.agencyId,
          agencyName: agenciesTable.name,
          role: accountMembersTable.role,
          permissions: accountMembersTable.permissions,
          visiblePipelineIds: accountMembersTable.visiblePipelineIds,
          visibleContactTags: accountMembersTable.visibleContactTags,
          isAccepted: accountMembersTable.isAccepted,
          createdAt: accountMembersTable.createdAt,
        })
        .from(accountMembersTable)
        .leftJoin(accountsTable, eq(accountMembersTable.accountId, accountsTable.id))
        .leftJoin(agenciesTable, eq(accountsTable.agencyId, agenciesTable.id))
        .where(eq(accountMembersTable.userId, id)),
    ]);

    res.json({ agencyMemberships, accountMemberships });
  },
);

// ── POST /admin/users/:id/agency-memberships ──────────────────────────────────
router.post(
  "/admin/users/:id/agency-memberships",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const id = parseInt(String(req.params["id"] ?? ""), 10);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid user id" }); return; }

    const parsed = addAgencyMembershipBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
      return;
    }
    const { agencyId, role, permissions } = parsed.data;

    const [user] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.id, id));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const [row] = await db
      .insert(agencyMembersTable)
      .values({
        agencyId,
        userId: id,
        role,
        permissions: permissions ?? {},
        invitedByUserId: req.user.id,
        inviteEmail: "",
        isAccepted: true,
        acceptedAt: new Date(),
      })
      .onConflictDoNothing()
      .returning();

    if (!row) {
      res.status(409).json({ error: "User already has a membership for this agency" });
      return;
    }

    writeAuditLog(buildMutationAudit({
      userId: req.user.id,
      action: "admin.user.agency_membership.add",
      entityType: "agency_member",
      entityId: row.id,
      after: { userId: id, agencyId, role },
      ipAddress: getClientIp(req),
    }));

    res.status(201).json(row);
  },
);

// ── PATCH /admin/users/:id/agency-memberships/:membershipId ───────────────────
router.patch(
  "/admin/users/:id/agency-memberships/:membershipId",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const id = parseInt(String(req.params["id"] ?? ""), 10);
    const membershipId = parseInt(String(req.params["membershipId"] ?? ""), 10);
    if (isNaN(id) || isNaN(membershipId)) { res.status(400).json({ error: "Invalid id" }); return; }

    const parsed = updateAgencyMembershipBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
      return;
    }

    const [existing] = await db
      .select()
      .from(agencyMembersTable)
      .where(eq(agencyMembersTable.id, membershipId));
    if (!existing || existing.userId !== id) { res.status(404).json({ error: "Membership not found" }); return; }

    const updates: Record<string, unknown> = {};
    if (parsed.data.role !== undefined) updates["role"] = parsed.data.role;
    if (parsed.data.permissions !== undefined) updates["permissions"] = parsed.data.permissions;

    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: "No fields to update" });
      return;
    }

    const [updated] = await db
      .update(agencyMembersTable)
      .set(updates)
      .where(eq(agencyMembersTable.id, membershipId))
      .returning();

    writeAuditLog(buildMutationAudit({
      userId: req.user.id,
      action: "admin.user.agency_membership.update",
      entityType: "agency_member",
      entityId: membershipId,
      before: { role: existing.role, permissions: existing.permissions },
      after: updates,
      ipAddress: getClientIp(req),
    }));

    res.json(updated);
  },
);

// ── DELETE /admin/users/:id/agency-memberships/:membershipId ──────────────────
router.delete(
  "/admin/users/:id/agency-memberships/:membershipId",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const id = parseInt(String(req.params["id"] ?? ""), 10);
    const membershipId = parseInt(String(req.params["membershipId"] ?? ""), 10);
    if (isNaN(id) || isNaN(membershipId)) { res.status(400).json({ error: "Invalid id" }); return; }

    const [existing] = await db
      .select({ id: agencyMembersTable.id, userId: agencyMembersTable.userId })
      .from(agencyMembersTable)
      .where(eq(agencyMembersTable.id, membershipId));
    if (!existing || existing.userId !== id) { res.status(404).json({ error: "Membership not found" }); return; }

    await db.delete(agencyMembersTable).where(eq(agencyMembersTable.id, membershipId));

    writeAuditLog(buildMutationAudit({
      userId: req.user.id,
      action: "admin.user.agency_membership.remove",
      entityType: "agency_member",
      entityId: membershipId,
      before: { userId: id },
      ipAddress: getClientIp(req),
    }));

    res.json({ ok: true });
  },
);

// ── POST /admin/users/:id/account-memberships ─────────────────────────────────
router.post(
  "/admin/users/:id/account-memberships",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const id = parseInt(String(req.params["id"] ?? ""), 10);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid user id" }); return; }

    const parsed = addAccountMembershipBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
      return;
    }
    const { accountId, role, permissions, visiblePipelineIds, visibleContactTags } = parsed.data;

    const [user] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.id, id));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const [row] = await db
      .insert(accountMembersTable)
      .values({
        accountId,
        userId: id,
        role,
        permissions: permissions ?? {},
        visiblePipelineIds: visiblePipelineIds ?? null,
        visibleContactTags: visibleContactTags ?? null,
        invitedByUserId: req.user.id,
        inviteEmail: "",
        isAccepted: true,
        acceptedAt: new Date(),
      })
      .onConflictDoNothing()
      .returning();

    if (!row) {
      res.status(409).json({ error: "User already has a membership for this account" });
      return;
    }

    writeAuditLog(buildMutationAudit({
      userId: req.user.id,
      action: "admin.user.account_membership.add",
      entityType: "account_member",
      entityId: row.id,
      after: { userId: id, accountId, role },
      ipAddress: getClientIp(req),
    }));

    res.status(201).json(row);
  },
);

// ── PATCH /admin/users/:id/account-memberships/:membershipId ──────────────────
router.patch(
  "/admin/users/:id/account-memberships/:membershipId",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const id = parseInt(String(req.params["id"] ?? ""), 10);
    const membershipId = parseInt(String(req.params["membershipId"] ?? ""), 10);
    if (isNaN(id) || isNaN(membershipId)) { res.status(400).json({ error: "Invalid id" }); return; }

    const parsed = updateAccountMembershipBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
      return;
    }

    const [existing] = await db
      .select()
      .from(accountMembersTable)
      .where(eq(accountMembersTable.id, membershipId));
    if (!existing || existing.userId !== id) { res.status(404).json({ error: "Membership not found" }); return; }

    const updates: Record<string, unknown> = {};
    if (parsed.data.role !== undefined) updates["role"] = parsed.data.role;
    if (parsed.data.permissions !== undefined) updates["permissions"] = parsed.data.permissions;
    if (parsed.data.visiblePipelineIds !== undefined) updates["visiblePipelineIds"] = parsed.data.visiblePipelineIds;
    if (parsed.data.visibleContactTags !== undefined) updates["visibleContactTags"] = parsed.data.visibleContactTags;

    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: "No fields to update" });
      return;
    }

    const [updated] = await db
      .update(accountMembersTable)
      .set(updates)
      .where(eq(accountMembersTable.id, membershipId))
      .returning();

    writeAuditLog(buildMutationAudit({
      userId: req.user.id,
      action: "admin.user.account_membership.update",
      entityType: "account_member",
      entityId: membershipId,
      before: { role: existing.role, permissions: existing.permissions },
      after: updates,
      ipAddress: getClientIp(req),
    }));

    res.json(updated);
  },
);

// ── DELETE /admin/users/:id/account-memberships/:membershipId ─────────────────
router.delete(
  "/admin/users/:id/account-memberships/:membershipId",
  authMiddleware,
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const id = parseInt(String(req.params["id"] ?? ""), 10);
    const membershipId = parseInt(String(req.params["membershipId"] ?? ""), 10);
    if (isNaN(id) || isNaN(membershipId)) { res.status(400).json({ error: "Invalid id" }); return; }

    const [existing] = await db
      .select({ id: accountMembersTable.id, userId: accountMembersTable.userId })
      .from(accountMembersTable)
      .where(eq(accountMembersTable.id, membershipId));
    if (!existing || existing.userId !== id) { res.status(404).json({ error: "Membership not found" }); return; }

    await db.delete(accountMembersTable).where(eq(accountMembersTable.id, membershipId));

    writeAuditLog(buildMutationAudit({
      userId: req.user.id,
      action: "admin.user.account_membership.remove",
      entityType: "account_member",
      entityId: membershipId,
      before: { userId: id },
      ipAddress: getClientIp(req),
    }));

    res.json({ ok: true });
  },
);

export default router;
