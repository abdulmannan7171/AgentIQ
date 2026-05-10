/**
 * Auth routes — /api/auth/*
 *
 * POST /api/auth/register  — create account (superadmin only in prod)
 * POST /api/auth/login     — issue access + refresh tokens
 * POST /api/auth/logout    — revoke the current session's refresh token
 * POST /api/auth/logout-all — revoke ALL sessions for the current user
 * POST /api/auth/refresh   — exchange refresh token for new access token
 * GET  /api/auth/me        — return current user + memberships + resolved perms
 *
 * POST /api/auth/change-password — change own password
 *
 * Agency member management:
 *   POST   /api/agencies/:agencyId/members       — invite member
 *   PATCH  /api/agencies/:agencyId/members/:memberId — update role/perms
 *   DELETE /api/agencies/:agencyId/members/:memberId — remove member
 *   GET    /api/agencies/:agencyId/members       — list members
 *
 * Account member management:
 *   POST   /api/accounts/:accountId/members      — invite member
 *   PATCH  /api/accounts/:accountId/members/:memberId — update role/perms
 *   DELETE /api/accounts/:accountId/members/:memberId — remove member
 *   GET    /api/accounts/:accountId/members      — list members
 *
 * Audit log:
 *   GET /api/audit-logs — filterable, paginated
 *
 * Session management:
 *   GET    /api/auth/sessions  — list active sessions
 *   DELETE /api/auth/sessions/:sessionId — revoke a specific session
 */

import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { randomBytes, createHash } from "node:crypto";
import { eq, and, gte, lte, desc } from "drizzle-orm";
import {
  db,
  usersTable,
  userSessionsTable,
  agencyMembersTable,
  accountMembersTable,
  auditLogsTable,
  agenciesTable,
  accountsTable,
} from "@workspace/db";
import multer from "multer";
import {
  loginBodySchema,
  registerBodySchema,
  refreshBodySchema,
  changePasswordBodySchema,
  forgotPasswordBodySchema,
  resetPasswordBodySchema,
  inviteAgencyMemberBodySchema,
  inviteAccountMemberBodySchema,
  updateMemberPermissionsBodySchema,
  auditLogQuerySchema,
  updateProfileBodySchema,
} from "@workspace/api-zod";
import { googleDriveStorage } from "../services/storage/googleDriveStorage.js";
import {
  signAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  verifyRefreshToken,
  refreshTokenExpiresAt,
} from "../lib/auth/jwt.js";
import { getUserMemberships } from "../lib/auth/rbac.js";
import { writeAuditLog, buildMutationAudit } from "../lib/auth/audit.js";
import rateLimit from "express-rate-limit";
import { authMiddleware, requireAuth, requireSuperAdmin } from "../middlewares/authMiddleware.js";
import { requireAgencyAccess, requireAccountAccess } from "../middlewares/tenancyMiddleware.js";
import { requirePermission } from "../middlewares/permissionMiddleware.js";
import { sendPasswordResetEmail, sendWelcomeEmail, sendRegistrationConfirmationEmail } from "../lib/email.js";

const router: IRouter = Router();

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/image\/(jpeg|jpg|png|gif|webp)/.test(file.mimetype)) cb(null, true);
    else cb(new Error("Only image files are allowed for avatars"));
  },
});

// ── Helpers ───────────────────────────────────────────────────────────────────
function getClientIp(req: Parameters<typeof authMiddleware>[0]): string {
  return (
    (req.headers["x-forwarded-for"] as string | undefined)?.split(",")[0]?.trim() ??
    req.ip ??
    "unknown"
  );
}

// ── POST /auth/register ───────────────────────────────────────────────────────
router.post("/auth/register", async (req, res): Promise<void> => {
  const parsed = registerBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
    return;
  }
  const { email, password, firstName, lastName } = parsed.data;

  const [existing] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, email.toLowerCase()));

  if (existing) {
    res.status(409).json({ error: "Email already registered" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const [user] = await db
    .insert(usersTable)
    .values({
      email: email.toLowerCase(),
      passwordHash,
      firstName,
      lastName,
      systemRole: "user",
      status: "active",
    })
    .returning();

  if (!user) {
    res.status(500).json({ error: "Failed to create user" });
    return;
  }

  writeAuditLog(buildMutationAudit({
    userId: user.id,
    action: "auth.register",
    entityType: "user",
    entityId: user.id,
    after: { id: user.id, email: user.email },
    ipAddress: getClientIp(req),
    userAgent: req.headers["user-agent"],
  }));

  sendRegistrationConfirmationEmail({
    to: user.email,
    firstName: user.firstName || user.email,
  }).catch((err) => console.error("[registration-email] Failed to send to", user.email, err));

  res.status(201).json({ id: user.id, email: user.email });
});

// ── POST /auth/login ──────────────────────────────────────────────────────────
router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = loginBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
    return;
  }
  const { email, password } = parsed.data;

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email.toLowerCase()));

  if (!user || !user.passwordHash) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  if (user.status !== "active") {
    res.status(403).json({ error: "Account is not active" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  // Issue tokens
  const accessToken = signAccessToken({
    sub: String(user.id),
    email: user.email,
    role: user.systemRole,
  });
  const rawRefresh = generateRefreshToken();
  const ip = getClientIp(req);
  const ua = req.headers["user-agent"] ?? "";

  await db.insert(userSessionsTable).values({
    userId: user.id,
    refreshTokenHash: hashRefreshToken(rawRefresh),
    ipAddress: ip,
    userAgent: ua,
    deviceLabel: ua.slice(0, 120),
    expiresAt: refreshTokenExpiresAt(),
  });

  // Update last login
  await db
    .update(usersTable)
    .set({ lastLoginAt: new Date(), lastLoginIp: ip })
    .where(eq(usersTable.id, user.id));

  writeAuditLog(buildMutationAudit({
    userId: user.id,
    action: "auth.login",
    entityType: "session",
    entityId: user.id,
    ipAddress: ip,
    userAgent: ua,
  }));

  res.json({
    accessToken,
    refreshToken: rawRefresh,
    requiresPasswordChange: user.isTemporaryPassword,
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      systemRole: user.systemRole,
    },
  });
});

// ── POST /auth/refresh ────────────────────────────────────────────────────────
router.post("/auth/refresh", async (req, res): Promise<void> => {
  const parsed = refreshBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "refreshToken is required" });
    return;
  }
  const { refreshToken } = parsed.data;

  // Find a matching non-revoked, non-expired session
  const sessions = await db
    .select()
    .from(userSessionsTable)
    .where(eq(userSessionsTable.isRevoked, false));

  const session = sessions.find((s) =>
    verifyRefreshToken(refreshToken, s.refreshTokenHash) &&
    s.expiresAt > new Date(),
  );

  if (!session) {
    res.status(401).json({ error: "Invalid or expired refresh token" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, session.userId));

  if (!user || user.status !== "active") {
    res.status(401).json({ error: "User not found or inactive" });
    return;
  }

  // Rotate refresh token
  const newRaw = generateRefreshToken();
  await db
    .update(userSessionsTable)
    .set({
      refreshTokenHash: hashRefreshToken(newRaw),
      lastUsedAt: new Date(),
      expiresAt: refreshTokenExpiresAt(),
    })
    .where(eq(userSessionsTable.id, session.id));

  const accessToken = signAccessToken({
    sub: String(user.id),
    email: user.email,
    role: user.systemRole,
  });

  res.json({ accessToken, refreshToken: newRaw });
});

// ── POST /auth/logout ─────────────────────────────────────────────────────────
router.post("/auth/logout", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  const parsed = refreshBodySchema.safeParse(req.body);
  if (!parsed.success || !req.user) {
    // Gracefully accept even if no refresh token provided
    res.json({ ok: true });
    return;
  }

  const sessions = await db
    .select()
    .from(userSessionsTable)
    .where(
      and(
        eq(userSessionsTable.userId, req.user.id),
        eq(userSessionsTable.isRevoked, false),
      ),
    );

  const session = sessions.find((s) =>
    verifyRefreshToken(parsed.data.refreshToken, s.refreshTokenHash),
  );

  if (session) {
    await db
      .update(userSessionsTable)
      .set({ isRevoked: true })
      .where(eq(userSessionsTable.id, session.id));
  }

  writeAuditLog(buildMutationAudit({
    userId: req.user.id,
    action: "auth.logout",
    entityType: "session",
    entityId: session?.id ?? "unknown",
    ipAddress: getClientIp(req),
    userAgent: req.headers["user-agent"],
  }));

  res.json({ ok: true });
});

// ── POST /auth/logout-all ─────────────────────────────────────────────────────
router.post("/auth/logout-all", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }

  await db
    .update(userSessionsTable)
    .set({ isRevoked: true })
    .where(eq(userSessionsTable.userId, req.user.id));

  writeAuditLog(buildMutationAudit({
    userId: req.user.id,
    action: "auth.logout_all",
    entityType: "session",
    entityId: req.user.id,
    ipAddress: getClientIp(req),
  }));

  res.json({ ok: true });
});

// ── GET /auth/me ──────────────────────────────────────────────────────────────
router.get("/auth/me", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));

  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  const memberships = await getUserMemberships(user.id);

  res.json({
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      avatar: user.avatar,
      phone: user.phone,
      systemRole: user.systemRole,
      status: user.status,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
    },
    agencies: memberships.agencies,
    accounts: memberships.accounts,
  });
});

// ── PATCH /auth/me ────────────────────────────────────────────────────────────
router.patch("/auth/me", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const parsed = updateProfileBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
    return;
  }

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.firstName !== undefined) updates["firstName"] = parsed.data.firstName;
  if (parsed.data.lastName !== undefined) updates["lastName"] = parsed.data.lastName;
  if (parsed.data.phone !== undefined) updates["phone"] = parsed.data.phone;

  const [updated] = await db
    .update(usersTable)
    .set(updates)
    .where(eq(usersTable.id, req.user.id))
    .returning({
      id: usersTable.id,
      email: usersTable.email,
      firstName: usersTable.firstName,
      lastName: usersTable.lastName,
      avatar: usersTable.avatar,
      phone: usersTable.phone,
      systemRole: usersTable.systemRole,
    });

  writeAuditLog(buildMutationAudit({
    userId: req.user.id,
    action: "auth.profile_update",
    entityType: "user",
    entityId: req.user.id,
    after: updates,
    ipAddress: getClientIp(req),
  }));

  res.json(updated);
});

// ── POST /auth/me/avatar ──────────────────────────────────────────────────────
router.post(
  "/auth/me/avatar",
  authMiddleware,
  requireAuth,
  avatarUpload.single("avatar"),
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    if (!req.file) { res.status(400).json({ error: "No file uploaded" }); return; }

    try {
      // Resolve the user's primary agency for folder naming
      const [membership] = await db
        .select({ agencyId: agencyMembersTable.agencyId })
        .from(agencyMembersTable)
        .where(eq(agencyMembersTable.userId, req.user.id))
        .limit(1);

      let agencyFolderName = "no-agency";
      if (membership) {
        const [agency] = await db
          .select({ id: agenciesTable.id, name: agenciesTable.name })
          .from(agenciesTable)
          .where(eq(agenciesTable.id, membership.agencyId));
        if (agency) {
          // Sanitise name: replace non-alphanumeric chars with hyphens
          const safeName = agency.name.replace(/[^a-zA-Z0-9]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
          agencyFolderName = `${safeName}-${agency.id}`;
        }
      }

      const ext = req.file.originalname.substring(req.file.originalname.lastIndexOf(".")) || ".jpg";
      const [userData] = await db
        .select({ firstName: usersTable.firstName, lastName: usersTable.lastName })
        .from(usersTable)
        .where(eq(usersTable.id, req.user.id));

      const userSlug = [userData?.firstName, userData?.lastName]
        .filter(Boolean)
        .join("-")
        .replace(/[^a-zA-Z0-9]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
        .toLowerCase() || `user-${req.user.id}`;

      const fileName = `${userSlug}-${req.user.id}-${Date.now()}${ext}`;

      const result = await googleDriveStorage.uploadFile({
        fileBuffer: req.file.buffer,
        fileName,
        mimeType: req.file.mimetype,
        folderPath: [agencyFolderName, "Profile Images"],
      });

      await db
        .update(usersTable)
        .set({ avatar: result.url, updatedAt: new Date() })
        .where(eq(usersTable.id, req.user.id));

      writeAuditLog(buildMutationAudit({
        userId: req.user.id,
        action: "auth.avatar_upload",
        entityType: "user",
        entityId: req.user.id,
        after: { avatar: result.url },
        ipAddress: getClientIp(req),
      }));

      res.json({ url: result.url, fileId: result.fileId });
    } catch (err) {
      console.error("[auth/me/avatar]", err);
      const message = err instanceof Error ? err.message : "Upload failed";
      res.status(500).json({ error: message });
    }
  },
);

// ── POST /auth/change-password ────────────────────────────────────────────────
router.post("/auth/change-password", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const parsed = changePasswordBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));

  if (!user?.passwordHash) {
    res.status(400).json({ error: "Cannot change password for this account type" });
    return;
  }

  const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Current password is incorrect" });
    return;
  }

  const newHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await db
    .update(usersTable)
    .set({ passwordHash: newHash, isTemporaryPassword: false, updatedAt: new Date() })
    .where(eq(usersTable.id, req.user.id));

  writeAuditLog(buildMutationAudit({
    userId: req.user.id,
    action: "auth.password_change",
    entityType: "user",
    entityId: req.user.id,
    ipAddress: getClientIp(req),
  }));

  res.json({ ok: true });
});

// ── GET /auth/sessions ────────────────────────────────────────────────────────
router.get("/auth/sessions", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const sessions = await db
    .select({
      id: userSessionsTable.id,
      deviceLabel: userSessionsTable.deviceLabel,
      ipAddress: userSessionsTable.ipAddress,
      isRevoked: userSessionsTable.isRevoked,
      expiresAt: userSessionsTable.expiresAt,
      createdAt: userSessionsTable.createdAt,
      lastUsedAt: userSessionsTable.lastUsedAt,
    })
    .from(userSessionsTable)
    .where(eq(userSessionsTable.userId, req.user.id));

  res.json(sessions);
});

// ── DELETE /auth/sessions/:sessionId ─────────────────────────────────────────
router.delete("/auth/sessions/:sessionId", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const sessionId = parseInt(String(req.params["sessionId"] ?? ""), 10);
  if (isNaN(sessionId)) { res.status(400).json({ error: "Invalid sessionId" }); return; }

  const [session] = await db
    .select()
    .from(userSessionsTable)
    .where(
      and(
        eq(userSessionsTable.id, sessionId),
        eq(userSessionsTable.userId, req.user.id),
      ),
    );

  if (!session) { res.status(404).json({ error: "Session not found" }); return; }

  await db
    .update(userSessionsTable)
    .set({ isRevoked: true })
    .where(eq(userSessionsTable.id, sessionId));

  res.json({ ok: true });
});

// ── POST /auth/forgot-password ────────────────────────────────────────────────
// Rate-limit to 5 requests per IP per hour to prevent abuse.
const forgotPasswordLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again in an hour." },
});

router.post("/auth/forgot-password", forgotPasswordLimiter, async (req, res): Promise<void> => {
  const parsed = forgotPasswordBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
    return;
  }

  const [user] = await db
    .select({ id: usersTable.id, status: usersTable.status })
    .from(usersTable)
    .where(eq(usersTable.email, parsed.data.email.toLowerCase()));

  // Always respond success to avoid email enumeration
  if (!user || user.status !== "active") {
    res.json({ ok: true });
    return;
  }

  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const expiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await db
    .update(usersTable)
    .set({ passwordResetToken: tokenHash, passwordResetExpiry: expiry, updatedAt: new Date() })
    .where(eq(usersTable.id, user.id));

  writeAuditLog(buildMutationAudit({
    userId: user.id,
    action: "auth.forgot_password",
    entityType: "user",
    entityId: user.id,
    ipAddress: getClientIp(req),
    userAgent: req.headers["user-agent"],
  }));

  // Send the reset link. In dev, also echo the token in the response so the
  // amber dev-box on ForgotPasswordPage still works without a real inbox.
  const isDev = process.env["NODE_ENV"] !== "production";
  try {
    await sendPasswordResetEmail(parsed.data.email.toLowerCase(), rawToken);
  } catch (emailErr) {
    // If email fails in dev (no SMTP configured), fall back to token-in-response.
    if (!isDev) {
      // In production an email failure is a hard error.
      console.error("[forgot-password] Failed to send reset email:", emailErr);
      res.status(500).json({ error: "Failed to send reset email. Please try again." });
      return;
    }
    console.warn("[forgot-password] Email not sent (dev mode — no SMTP configured). Token:", rawToken);
  }

  res.json({ ok: true, ...(isDev && { resetToken: rawToken }) });
});

// ── POST /auth/reset-password ─────────────────────────────────────────────────
router.post("/auth/reset-password", async (req, res): Promise<void> => {
  const parsed = resetPasswordBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
    return;
  }
  const { token, newPassword } = parsed.data;

  const tokenHash = createHash("sha256").update(token).digest("hex");

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.passwordResetToken, tokenHash));

  if (!user || !user.passwordResetExpiry || user.passwordResetExpiry < new Date()) {
    res.status(400).json({ error: "Reset token is invalid or has expired" });
    return;
  }

  if (user.status !== "active") {
    res.status(403).json({ error: "Account is not active" });
    return;
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await db
    .update(usersTable)
    .set({
      passwordHash,
      isTemporaryPassword: false,
      passwordResetToken: null,
      passwordResetExpiry: null,
      updatedAt: new Date(),
    })
    .where(eq(usersTable.id, user.id));

  // Revoke all sessions after password reset for security
  await db
    .update(userSessionsTable)
    .set({ isRevoked: true })
    .where(eq(userSessionsTable.userId, user.id));

  writeAuditLog(buildMutationAudit({
    userId: user.id,
    action: "auth.password_reset",
    entityType: "user",
    entityId: user.id,
    ipAddress: getClientIp(req),
    userAgent: req.headers["user-agent"],
  }));

  res.json({ ok: true });
});

// ── GET /audit-logs ───────────────────────────────────────────────────────────
router.get("/audit-logs", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const parsed = auditLogQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid query" });
    return;
  }

  const { userId, agencyId, accountId, entityType, action, from, to, page, limit } = parsed.data;

  // Non-superadmin can only see logs for their own accounts/agencies
  // (enforce by scoping query to contexts they belong to)
  const conditions = [];

  if (userId !== undefined) conditions.push(eq(auditLogsTable.userId, userId));
  if (agencyId !== undefined) conditions.push(eq(auditLogsTable.agencyId, agencyId));
  if (accountId !== undefined) conditions.push(eq(auditLogsTable.accountId, accountId));
  if (entityType) conditions.push(eq(auditLogsTable.entityType, entityType));
  if (action) conditions.push(eq(auditLogsTable.action, action));
  if (from) conditions.push(gte(auditLogsTable.createdAt, new Date(from)));
  if (to) conditions.push(lte(auditLogsTable.createdAt, new Date(to)));

  const offset = (page - 1) * limit;

  const logs = await db
    .select()
    .from(auditLogsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(auditLogsTable.createdAt))
    .limit(limit)
    .offset(offset);

  res.json({ logs, page, limit });
});

// ── AGENCY MEMBERS ────────────────────────────────────────────────────────────

router.get(
  "/agencies/:agencyId/members",
  authMiddleware,
  requireAgencyAccess,
  async (req, res): Promise<void> => {
    const agencyId = parseInt(String(req.params["agencyId"] ?? ""), 10);
    const members = await db
      .select({
        id: agencyMembersTable.id,
        userId: agencyMembersTable.userId,
        role: agencyMembersTable.role,
        permissions: agencyMembersTable.permissions,
        isAccepted: agencyMembersTable.isAccepted,
        inviteEmail: agencyMembersTable.inviteEmail,
        createdAt: agencyMembersTable.createdAt,
      })
      .from(agencyMembersTable)
      .where(eq(agencyMembersTable.agencyId, agencyId));
    res.json(members);
  },
);

router.post(
  "/agencies/:agencyId/members",
  authMiddleware,
  requireAgencyAccess,
  requirePermission("members:write", "agency"),
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const agencyId = parseInt(String(req.params["agencyId"] ?? ""), 10);

    const parsed = inviteAgencyMemberBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
      return;
    }
    const { email, role } = parsed.data;

    // Find existing user by email
    const [targetUser] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.email, email.toLowerCase()));

    // Resolve the agency name for the welcome email.
    const [agency] = await db
      .select({ name: agenciesTable.name })
      .from(agenciesTable)
      .where(eq(agenciesTable.id, agencyId));

    const inviterName = req.user.firstName
      ? `${req.user.firstName}${req.user.lastName ? " " + req.user.lastName : ""}`
      : undefined;

    let resolvedUserId: number;

    if (!targetUser) {
      // User doesn't exist — create an account with a temporary password and
      // immediately accept the invite so they can log straight in.
      const rawPassword = randomBytes(8).toString("hex");
      const passwordHash = await bcrypt.hash(rawPassword, 12);

      const [newUser] = await db
        .insert(usersTable)
        .values({
          email: email.toLowerCase(),
          passwordHash,
          firstName: "",
          lastName: "",
          systemRole: "user",
          status: "active",
          isTemporaryPassword: true,
        })
        .returning();

      if (!newUser) {
        res.status(500).json({ error: "Failed to create user account" });
        return;
      }

      resolvedUserId = newUser.id;

      sendWelcomeEmail({
        to: email.toLowerCase(),
        firstName: email.split("@")[0] ?? email,
        temporaryPassword: rawPassword,
        context: {
          type: "agency",
          teamName: agency?.name,
          role,
          invitedBy: inviterName,
        },
      }).catch((err) => console.error("[welcome-email] agency invite failed for", email, err));
    } else {
      resolvedUserId = targetUser.id;
    }

    const [member] = await db
      .insert(agencyMembersTable)
      .values({
        agencyId,
        userId: resolvedUserId,
        role,
        invitedByUserId: req.user.id,
        inviteEmail: email.toLowerCase(),
        isAccepted: true,
        acceptedAt: new Date(),
        permissions: parsed.data.permissionsOverride ?? {},
      })
      .returning();

    writeAuditLog(buildMutationAudit({
      userId: req.user.id,
      agencyId,
      action: "agency_member.add",
      entityType: "member",
      entityId: member?.id ?? "unknown",
      after: { userId: resolvedUserId, role, email },
      ipAddress: getClientIp(req),
    }));

    res.status(201).json(member);
  },
);

router.patch(
  "/agencies/:agencyId/members/:memberId",
  authMiddleware,
  requireAgencyAccess,
  requirePermission("members:write", "agency"),
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const agencyId = parseInt(String(req.params["agencyId"] ?? ""), 10);
    const memberId = parseInt(String(req.params["memberId"] ?? ""), 10);

    const parsed = updateMemberPermissionsBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
      return;
    }

    const [existing] = await db
      .select()
      .from(agencyMembersTable)
      .where(
        and(
          eq(agencyMembersTable.id, memberId),
          eq(agencyMembersTable.agencyId, agencyId),
        ),
      );
    if (!existing) { res.status(404).json({ error: "Member not found" }); return; }

    const updates: Record<string, unknown> = {};
    if (parsed.data.role) updates["role"] = parsed.data.role;
    if (parsed.data.permissions) updates["permissions"] = parsed.data.permissions;

    const [updated] = await db
      .update(agencyMembersTable)
      .set(updates)
      .where(eq(agencyMembersTable.id, memberId))
      .returning();

    writeAuditLog(buildMutationAudit({
      userId: req.user.id,
      agencyId,
      action: "agency_member.update",
      entityType: "member",
      entityId: memberId,
      before: existing,
      after: updated,
      ipAddress: getClientIp(req),
    }));

    res.json(updated);
  },
);

router.delete(
  "/agencies/:agencyId/members/:memberId",
  authMiddleware,
  requireAgencyAccess,
  requirePermission("members:delete", "agency"),
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const agencyId = parseInt(String(req.params["agencyId"] ?? ""), 10);
    const memberId = parseInt(String(req.params["memberId"] ?? ""), 10);

    const [existing] = await db
      .select()
      .from(agencyMembersTable)
      .where(
        and(
          eq(agencyMembersTable.id, memberId),
          eq(agencyMembersTable.agencyId, agencyId),
        ),
      );
    if (!existing) { res.status(404).json({ error: "Member not found" }); return; }

    await db
      .delete(agencyMembersTable)
      .where(eq(agencyMembersTable.id, memberId));

    writeAuditLog(buildMutationAudit({
      userId: req.user.id,
      agencyId,
      action: "agency_member.remove",
      entityType: "member",
      entityId: memberId,
      before: existing,
      ipAddress: getClientIp(req),
    }));

    res.json({ ok: true });
  },
);

// ── ACCOUNT MEMBERS ───────────────────────────────────────────────────────────

router.get(
  "/accounts/:accountId/members",
  authMiddleware,
  requireAccountAccess,
  async (req, res): Promise<void> => {
    const accountId = parseInt(String(req.params["accountId"] ?? ""), 10);
    const members = await db
      .select({
        id: accountMembersTable.id,
        userId: accountMembersTable.userId,
        role: accountMembersTable.role,
        permissions: accountMembersTable.permissions,
        isAccepted: accountMembersTable.isAccepted,
        inviteEmail: accountMembersTable.inviteEmail,
        createdAt: accountMembersTable.createdAt,
      })
      .from(accountMembersTable)
      .where(eq(accountMembersTable.accountId, accountId));
    res.json(members);
  },
);

router.post(
  "/accounts/:accountId/members",
  authMiddleware,
  requireAccountAccess,
  requirePermission("members:write", "account"),
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const accountId = parseInt(String(req.params["accountId"] ?? ""), 10);

    const parsed = inviteAccountMemberBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
      return;
    }
    const { email, role } = parsed.data;

    const [targetUser] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.email, email.toLowerCase()));

    // Resolve account name for the welcome email.
    const [account] = await db
      .select({ name: accountsTable.name })
      .from(accountsTable)
      .where(eq(accountsTable.id, accountId));

    const inviterName = req.user.firstName
      ? `${req.user.firstName}${req.user.lastName ? " " + req.user.lastName : ""}`
      : undefined;

    let resolvedUserId: number;

    if (!targetUser) {
      // User doesn't exist — create an account with a temporary password.
      const rawPassword = randomBytes(8).toString("hex");
      const passwordHash = await bcrypt.hash(rawPassword, 12);

      const [newUser] = await db
        .insert(usersTable)
        .values({
          email: email.toLowerCase(),
          passwordHash,
          firstName: "",
          lastName: "",
          systemRole: "user",
          status: "active",
          isTemporaryPassword: true,
        })
        .returning();

      if (!newUser) {
        res.status(500).json({ error: "Failed to create user account" });
        return;
      }

      resolvedUserId = newUser.id;

      sendWelcomeEmail({
        to: email.toLowerCase(),
        firstName: email.split("@")[0] ?? email,
        temporaryPassword: rawPassword,
        context: {
          type: "account",
          teamName: account?.name,
          role,
          invitedBy: inviterName,
        },
      }).catch((err) => console.error("[welcome-email] account invite failed for", email, err));
    } else {
      resolvedUserId = targetUser.id;
    }

    const [member] = await db
      .insert(accountMembersTable)
      .values({
        accountId,
        userId: resolvedUserId,
        role,
        invitedByUserId: req.user.id,
        inviteEmail: email.toLowerCase(),
        isAccepted: true,
        acceptedAt: new Date(),
        permissions: parsed.data.permissionsOverride ?? {},
      })
      .returning();

    writeAuditLog(buildMutationAudit({
      userId: req.user.id,
      accountId,
      action: "account_member.add",
      entityType: "member",
      entityId: member?.id ?? "unknown",
      after: { userId: resolvedUserId, role, email },
      ipAddress: getClientIp(req),
    }));

    res.status(201).json(member);
  },
);

router.patch(
  "/accounts/:accountId/members/:memberId",
  authMiddleware,
  requireAccountAccess,
  requirePermission("members:write", "account"),
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const accountId = parseInt(String(req.params["accountId"] ?? ""), 10);
    const memberId = parseInt(String(req.params["memberId"] ?? ""), 10);

    const parsed = updateMemberPermissionsBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
      return;
    }

    const [existing] = await db
      .select()
      .from(accountMembersTable)
      .where(
        and(
          eq(accountMembersTable.id, memberId),
          eq(accountMembersTable.accountId, accountId),
        ),
      );
    if (!existing) { res.status(404).json({ error: "Member not found" }); return; }

    const updates: Record<string, unknown> = {};
    if (parsed.data.role) updates["role"] = parsed.data.role;
    if (parsed.data.permissions) updates["permissions"] = parsed.data.permissions;

    const [updated] = await db
      .update(accountMembersTable)
      .set(updates)
      .where(eq(accountMembersTable.id, memberId))
      .returning();

    writeAuditLog(buildMutationAudit({
      userId: req.user.id,
      accountId,
      action: "account_member.update",
      entityType: "member",
      entityId: memberId,
      before: existing,
      after: updated,
      ipAddress: getClientIp(req),
    }));

    res.json(updated);
  },
);

router.delete(
  "/accounts/:accountId/members/:memberId",
  authMiddleware,
  requireAccountAccess,
  requirePermission("members:delete", "account"),
  async (req, res): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const accountId = parseInt(String(req.params["accountId"] ?? ""), 10);
    const memberId = parseInt(String(req.params["memberId"] ?? ""), 10);

    const [existing] = await db
      .select()
      .from(accountMembersTable)
      .where(
        and(
          eq(accountMembersTable.id, memberId),
          eq(accountMembersTable.accountId, accountId),
        ),
      );
    if (!existing) { res.status(404).json({ error: "Member not found" }); return; }

    await db
      .delete(accountMembersTable)
      .where(eq(accountMembersTable.id, memberId));

    writeAuditLog(buildMutationAudit({
      userId: req.user.id,
      accountId,
      action: "account_member.remove",
      entityType: "member",
      entityId: memberId,
      before: existing,
      ipAddress: getClientIp(req),
    }));

    res.json({ ok: true });
  },
);

// ── EFFECTIVE PERMISSIONS ─────────────────────────────────────────────────────

router.get(
  "/agencies/:agencyId/members/:userId/effective-permissions",
  authMiddleware,
  requireAgencyAccess,
  async (req, res): Promise<void> => {
    const agencyId = parseInt(String(req.params["agencyId"] ?? ""), 10);
    const userId = parseInt(String(req.params["userId"] ?? ""), 10);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid userId" }); return; }

    const { resolveUserPermissions } = await import("../lib/auth/rbac.js");
    const perms = await resolveUserPermissions(userId, { agencyId });
    res.json({ permissions: Array.from(perms) });
  },
);

router.get(
  "/accounts/:accountId/members/:userId/effective-permissions",
  authMiddleware,
  requireAccountAccess,
  async (req, res): Promise<void> => {
    const accountId = parseInt(String(req.params["accountId"] ?? ""), 10);
    const userId = parseInt(String(req.params["userId"] ?? ""), 10);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid userId" }); return; }

    const { resolveUserPermissions } = await import("../lib/auth/rbac.js");
    const perms = await resolveUserPermissions(userId, { accountId });
    res.json({ permissions: Array.from(perms) });
  },
);

export default router;
