import { Router, type IRouter } from "express";
import { db, accountsTable, dealsTable, reviewsTable, inboxMessagesTable, agencyMembersTable, accountMembersTable } from "@workspace/db";
import { eq, avg, count, sum, and, inArray } from "drizzle-orm";
import {
  createAccountBodySchema,
  updateAccountProfileSchema,
  GetAccountParams,
  GetAccountStatsParams,
} from "@workspace/api-zod";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { enforceAgencyAccountLimit, AccessLimitError } from "../lib/accessLimits.js";

const router: IRouter = Router();

router.get("/accounts", authMiddleware, async (req, res): Promise<void> => {
  const user = req.user;
  const agencyIdRaw = req.query.agencyId;

  // AUTH_BYPASS (dev) or superadmin → return all with no filtering
  if (!user || user.systemRole === "superadmin") {
    if (agencyIdRaw !== undefined) {
      const agencyId = parseInt(String(agencyIdRaw));
      if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agencyId" }); return; }
      const accounts = await db.select().from(accountsTable).where(eq(accountsTable.agencyId, agencyId)).orderBy(accountsTable.createdAt);
      res.json(accounts);
      return;
    }
    const accounts = await db.select().from(accountsTable).orderBy(accountsTable.createdAt);
    res.json(accounts);
    return;
  }

  // Resolve user's agency memberships to check if they're an agency owner/admin
  const agencyMemberships = await db
    .select({ agencyId: agencyMembersTable.agencyId, role: agencyMembersTable.role })
    .from(agencyMembersTable)
    .where(and(
      eq(agencyMembersTable.userId, user.id),
      eq(agencyMembersTable.isAccepted, true),
    ));

  const isAgencyAdmin = agencyMemberships.some((m) => ["owner", "admin"].includes(m.role));

  if (isAgencyAdmin) {
    // Agency owner/admin can see all accounts within their agencies
    const userAgencyIds = agencyMemberships.map((m) => m.agencyId);

    if (agencyIdRaw !== undefined) {
      const agencyId = parseInt(String(agencyIdRaw));
      if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agencyId" }); return; }
      if (!userAgencyIds.includes(agencyId)) { res.json([]); return; }
      const accounts = await db.select().from(accountsTable).where(eq(accountsTable.agencyId, agencyId)).orderBy(accountsTable.createdAt);
      res.json(accounts);
      return;
    }

    const accounts = await db.select().from(accountsTable)
      .where(inArray(accountsTable.agencyId, userAgencyIds))
      .orderBy(accountsTable.createdAt);
    res.json(accounts);
    return;
  }

  // Account-level users: only their explicitly assigned accounts
  const accountMemberships = await db
    .select({ accountId: accountMembersTable.accountId })
    .from(accountMembersTable)
    .where(and(
      eq(accountMembersTable.userId, user.id),
      eq(accountMembersTable.isAccepted, true),
    ));

  if (accountMemberships.length === 0) {
    res.json([]);
    return;
  }

  const accountIds = accountMemberships.map((m) => m.accountId);

  if (agencyIdRaw !== undefined) {
    const agencyId = parseInt(String(agencyIdRaw));
    if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agencyId" }); return; }
    const accounts = await db.select().from(accountsTable)
      .where(and(
        eq(accountsTable.agencyId, agencyId),
        inArray(accountsTable.id, accountIds),
      ))
      .orderBy(accountsTable.createdAt);
    res.json(accounts);
    return;
  }

  const accounts = await db.select().from(accountsTable)
    .where(inArray(accountsTable.id, accountIds))
    .orderBy(accountsTable.createdAt);
  res.json(accounts);
});

router.post("/accounts", async (req, res): Promise<void> => {
  const parsed = createAccountBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
    return;
  }

  const { agencyId, ...rest } = parsed.data;

  // Enforce agency account limit if creating under an agency
  if (agencyId) {
    try {
      await enforceAgencyAccountLimit(agencyId);
    } catch (e) {
      if (e instanceof AccessLimitError) {
        res.status(403).json({ error: e.message });
        return;
      }
      throw e;
    }
  }

  const [account] = await db.insert(accountsTable).values({
    ...rest,
    agencyId: agencyId ?? null,
  }).returning();
  res.status(201).json(account);
});

router.patch("/accounts/:accountId", async (req, res): Promise<void> => {
  const params = GetAccountParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = updateAccountProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid input" });
    return;
  }
  const [updated] = await db
    .update(accountsTable)
    .set(parsed.data)
    .where(eq(accountsTable.id, params.data.accountId))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Account not found" });
    return;
  }
  res.json(updated);
});

router.get("/accounts/:accountId", async (req, res): Promise<void> => {
  const params = GetAccountParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [account] = await db.select().from(accountsTable).where(eq(accountsTable.id, params.data.accountId));
  if (!account) {
    res.status(404).json({ error: "Account not found" });
    return;
  }
  res.json(account);
});

/* ── Status transitions (active / suspended / archived) ─────── */
router.patch("/accounts/:accountId/status", authMiddleware, async (req, res): Promise<void> => {
  const params = GetAccountParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const status = req.body?.status;
  const VALID = ["active", "suspended", "archived"];
  if (!status || !VALID.includes(status)) {
    res.status(400).json({ error: `status must be one of: ${VALID.join(", ")}` });
    return;
  }

  const [updated] = await db
    .update(accountsTable)
    .set({ status })
    .where(eq(accountsTable.id, params.data.accountId))
    .returning();

  if (!updated) { res.status(404).json({ error: "Account not found" }); return; }
  res.json(updated);
});

/* ── Soft-delete (sets status to archived) ─────────────────── */
router.delete("/accounts/:accountId", authMiddleware, async (req, res): Promise<void> => {
  const params = GetAccountParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [updated] = await db
    .update(accountsTable)
    .set({ status: "archived" })
    .where(eq(accountsTable.id, params.data.accountId))
    .returning();

  if (!updated) { res.status(404).json({ error: "Account not found" }); return; }
  res.status(200).json({ ok: true });
});

router.get("/accounts/:accountId/stats", async (req, res): Promise<void> => {
  const params = GetAccountStatsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const { accountId } = params.data;

  const [account] = await db.select().from(accountsTable).where(eq(accountsTable.id, accountId));
  if (!account) {
    res.status(404).json({ error: "Account not found" });
    return;
  }

  const deals = await db.select().from(dealsTable).where(eq(dealsTable.accountId, accountId));
  const reviews = await db.select().from(reviewsTable).where(eq(reviewsTable.accountId, accountId));
  const unreadMessages = await db.select().from(inboxMessagesTable).where(eq(inboxMessagesTable.accountId, accountId));

  const pipelineValue = deals.reduce((sum, d) => sum + (d.value ?? 0), 0);
  const closedDeals = deals.filter(d => d.stage === "complete" || d.stage === "treatment_done").length;
  const avgRating = reviews.length > 0
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : 0;
  const aiHandled = Math.round((account.leadsThisMonth ?? 0) * (account.aiHandledPercent ?? 0) / 100);

  res.json({
    accountId,
    newLeads: account.leadsThisMonth ?? 0,
    leadsChange: 12,
    revenue: account.mrr ?? 0,
    revenueChange: 8.4,
    aiHandled,
    aiHandledChange: 5,
    avgResponseTime: "28s",
    responseChange: -3.2,
    pipelineValue,
    closedDeals,
    reviewRating: Math.round(avgRating * 10) / 10,
    totalReviews: reviews.length,
  });
});

export default router;
