import { Router, type IRouter } from "express";
import { db, dealsTable, inboxMessagesTable, flowsTable, pulseEventsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { GetReportsOverviewParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/accounts/:accountId/reports/overview", async (req, res): Promise<void> => {
  const params = GetReportsOverviewParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const { accountId } = params.data;

  const deals = await db.select().from(dealsTable).where(eq(dealsTable.accountId, accountId));
  const messages = await db.select().from(inboxMessagesTable).where(eq(inboxMessagesTable.accountId, accountId));
  const flows = await db.select().from(flowsTable).where(eq(flowsTable.accountId, accountId));

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const currentMonth = new Date().getMonth();
  const revenueByMonth = months.map((month, i) => ({
    month,
    revenue: i <= currentMonth ? Math.round(12000 + Math.random() * 8000 + (i * 800)) : 0,
  }));

  const leadSources = [
    { source: "Google", count: 45, percent: 40 },
    { source: "Facebook", count: 28, percent: 25 },
    { source: "Instagram", count: 22, percent: 19 },
    { source: "Referral", count: 11, percent: 10 },
    { source: "Other", count: 7, percent: 6 },
  ];

  const aiHandledMessages = messages.filter(m => m.isAiHandled).length;

  const topFlows = flows
    .sort((a, b) => (b.triggersThisMonth ?? 0) - (a.triggersThisMonth ?? 0))
    .slice(0, 5)
    .map(f => ({
      name: f.name,
      triggers: f.triggersThisMonth ?? 0,
      conversions: Math.round((f.triggersThisMonth ?? 0) * 0.6),
    }));

  res.json({
    accountId,
    revenueByMonth,
    leadSources,
    aiPerformance: {
      totalHandled: aiHandledMessages,
      booked: Math.round(aiHandledMessages * 0.62),
      bookingRate: 62,
      avgResponseSeconds: 28,
    },
    topFlows,
  });
});

export default router;
