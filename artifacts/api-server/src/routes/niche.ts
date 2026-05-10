import { Router, type IRouter } from "express";
import { db, membershipsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { GetSeasonalForecastParams, ListMembershipsParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/accounts/:accountId/seasonal-forecast", async (req, res): Promise<void> => {
  const params = GetSeasonalForecastParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const month = new Date().getMonth();
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const demandScores = [55, 48, 62, 72, 88, 95, 98, 92, 85, 70, 60, 50];

  res.json({
    accountId: params.data.accountId,
    currentSeason: month >= 5 && month <= 8 ? "Summer" : month >= 9 && month <= 11 ? "Fall" : month <= 1 || month === 11 ? "Winter" : "Spring",
    demandLevel: demandScores[month] >= 90 ? "peak" : demandScores[month] >= 75 ? "high" : demandScores[month] >= 60 ? "normal" : "low",
    predictedPeakWeeks: 3,
    recommendedActions: [
      "Launch summer AC maintenance campaign now",
      "Pre-book technicians for peak load weeks",
      "Increase Google Ads budget by 40%",
      "Send seasonal check-up reminder to past customers",
    ],
    forecastByMonth: months.map((m, i) => ({
      month: m,
      demandScore: demandScores[i],
      isCurrentMonth: i === month,
    })),
  });
});

router.get("/accounts/:accountId/memberships", async (req, res): Promise<void> => {
  const params = ListMembershipsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const memberships = await db
    .select()
    .from(membershipsTable)
    .where(eq(membershipsTable.accountId, params.data.accountId));
  res.json(memberships);
});

export default router;
