import { Router, type IRouter } from "express";
import { db, accountsTable, pulseEventsTable, inboxMessagesTable, dealsTable, reviewsTable, agenciesTable, agencyMembersTable, agencyProductsTable, productsTable } from "@workspace/db";
import { desc, eq, sql, inArray, and } from "drizzle-orm";
import { authMiddleware, requireAuth } from "../middlewares/authMiddleware.js";

const router: IRouter = Router();

/** Helper: get all account IDs belonging to an agency */
async function getAgencyAccountIds(agencyId: number): Promise<number[]> {
  const accounts = await db
    .select({ id: accountsTable.id })
    .from(accountsTable)
    .where(eq(accountsTable.agencyId, agencyId));
  return accounts.map((a) => a.id);
}

router.get("/agency/:agencyId/stats", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params.agencyId));
  if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agencyId" }); return; }

  const accounts = await db.select().from(accountsTable).where(eq(accountsTable.agencyId, agencyId));
  const totalMrr = accounts.reduce((sum, a) => sum + (a.mrr ?? 0), 0);
  const totalLeads = accounts.reduce((sum, a) => sum + (a.leadsThisMonth ?? 0), 0);
  const totalAiHandled = accounts.reduce((sum, a) => sum + Math.round((a.leadsThisMonth ?? 0) * (a.aiHandledPercent ?? 0) / 100), 0);
  const homeCount = accounts.filter(a => a.niche === "home_services").length;
  const medSpaCount = accounts.filter(a => a.niche === "med_spa").length;
  const activeCount = accounts.filter(a => a.status === "active").length;

  res.json({
    totalAccounts: accounts.length,
    activeAccounts: activeCount,
    totalMrr,
    totalLeadsToday: Math.round(totalLeads / 30),
    totalLeadsHandledByAi: Math.round(totalAiHandled / 30),
    homeServicesCount: homeCount,
    medSpaCount,
  });
});

router.get("/agency/:agencyId/pulse-activity", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params.agencyId));
  if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agencyId" }); return; }

  const accountIds = await getAgencyAccountIds(agencyId);
  if (accountIds.length === 0) { res.json([]); return; }

  const events = await db
    .select()
    .from(pulseEventsTable)
    .where(inArray(pulseEventsTable.accountId, accountIds))
    .orderBy(desc(pulseEventsTable.timestamp))
    .limit(20);
  res.json(events);
});

router.get("/agency/:agencyId/inbox", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params.agencyId));
  if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agencyId" }); return; }

  const accountIds = await getAgencyAccountIds(agencyId);
  if (accountIds.length === 0) { res.json([]); return; }

  const messages = await db
    .select({
      id: inboxMessagesTable.id,
      accountId: inboxMessagesTable.accountId,
      accountName: accountsTable.name,
      niche: accountsTable.niche,
      contactName: inboxMessagesTable.contactName,
      channel: inboxMessagesTable.channel,
      preview: inboxMessagesTable.preview,
      isRead: sql<boolean>`NOT ${inboxMessagesTable.isUnread}`,
      pulseHandled: inboxMessagesTable.isAiHandled,
      pulseTag: sql<string | null>`NULL`,
      createdAt: inboxMessagesTable.timestamp,
    })
    .from(inboxMessagesTable)
    .innerJoin(accountsTable, eq(inboxMessagesTable.accountId, accountsTable.id))
    .where(inArray(inboxMessagesTable.accountId, accountIds))
    .orderBy(desc(inboxMessagesTable.timestamp))
    .limit(50);

  res.json(messages);
});


router.get("/agency/:agencyId/reports", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params.agencyId));
  if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agencyId" }); return; }

  const accounts = await db.select().from(accountsTable).where(eq(accountsTable.agencyId, agencyId));
  if (accounts.length === 0) {
    res.json({ totalLeads: 0, pulseBookings: 0, revenueRecovered: 0, reviewsGenerated: 0, accounts: [] });
    return;
  }

  const accountIds = accounts.map((a) => a.id);
  const deals = await db.select().from(dealsTable).where(inArray(dealsTable.accountId, accountIds));
  const reviews = await db.select().from(reviewsTable).where(inArray(reviewsTable.accountId, accountIds));

  const accountReports = accounts.map(account => {
    const accountDeals = deals.filter(d => d.accountId === account.id);
    const accountReviews = reviews.filter(r => r.accountId === account.id);
    const avgRating = accountReviews.length > 0
      ? accountReviews.reduce((sum, r) => sum + r.rating, 0) / accountReviews.length
      : 0;

    const leads = account.leadsThisMonth ?? 0;
    const booked = Math.round(leads * 0.6);
    const revenue = accountDeals.reduce((sum, d) => sum + (d.value ?? 0), 0);
    const conversionPct = leads > 0 ? Math.round((booked / leads) * 100) : 0;

    return {
      accountId: account.id,
      accountName: account.name,
      niche: account.niche,
      leads,
      booked,
      conversionPct,
      revenue,
      reviewRating: Math.round(avgRating * 10) / 10,
      reviewCount: accountReviews.length,
    };
  });

  const totalLeads = accountReports.reduce((sum, a) => sum + a.leads, 0);
  const pulseBookings = Math.round(totalLeads * 0.6);
  const revenueRecovered = accountReports.reduce((sum, a) => sum + a.revenue, 0);
  const reviewsGenerated = reviews.length;

  res.json({
    totalLeads,
    pulseBookings,
    revenueRecovered,
    reviewsGenerated,
    accounts: accountReports,
  });
});

/* ── Quota endpoint ─────────────────────────────────────────────── */
router.get("/agency/:agencyId/quota", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params.agencyId));
  if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agencyId" }); return; }

  const [agency] = await db.select({
    maxAccounts: agenciesTable.maxAccounts,
    maxMembers: agenciesTable.maxMembers,
    maxAccountMembers: agenciesTable.maxAccountMembers,
  }).from(agenciesTable).where(eq(agenciesTable.id, agencyId));

  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }

  const [accountCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(accountsTable)
    .where(eq(accountsTable.agencyId, agencyId));

  const [memberCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(agencyMembersTable)
    .where(eq(agencyMembersTable.agencyId, agencyId));

  res.json({
    accounts: { used: accountCount?.count ?? 0, max: agency.maxAccounts },
    members: { used: memberCount?.count ?? 0, max: agency.maxMembers },
    accountMembers: { max: agency.maxAccountMembers },
  });
});

/* ── Agency products (assigned + enabled) ──────────────────────── */
router.get("/agency/:agencyId/products", authMiddleware, requireAuth, async (req, res): Promise<void> => {
  const agencyId = parseInt(String(req.params.agencyId));
  if (isNaN(agencyId)) { res.status(400).json({ error: "Invalid agencyId" }); return; }

  const rows = await db
    .select({
      id: productsTable.id,
      slug: productsTable.slug,
      name: productsTable.name,
      description: productsTable.description,
      icon: productsTable.icon,
      color: productsTable.color,
      category: productsTable.category,
      isEnabled: agencyProductsTable.isEnabled,
      expiresAt: agencyProductsTable.expiresAt,
    })
    .from(agencyProductsTable)
    .innerJoin(productsTable, eq(agencyProductsTable.productId, productsTable.id))
    .where(and(
      eq(agencyProductsTable.agencyId, agencyId),
      eq(agencyProductsTable.isEnabled, true),
    ));

  res.json(rows);
});

export default router;
