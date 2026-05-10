import { Router, type IRouter } from "express";
import { db, reviewsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { ListReviewsParams, GetReviewSummaryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/accounts/:accountId/reviews", async (req, res): Promise<void> => {
  const params = ListReviewsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const reviews = await db
    .select()
    .from(reviewsTable)
    .where(eq(reviewsTable.accountId, params.data.accountId))
    .orderBy(desc(reviewsTable.createdAt));

  res.json(reviews.map(r => ({
    ...r,
    text: r.reviewText,
  })));
});

router.get("/accounts/:accountId/reviews/summary", async (req, res): Promise<void> => {
  const params = GetReviewSummaryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const reviews = await db
    .select()
    .from(reviewsTable)
    .where(eq(reviewsTable.accountId, params.data.accountId));

  const avgRating = reviews.length > 0
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : 0;
  const responded = reviews.filter(r => r.isAiResponded).length;
  const thisMonth = reviews.filter(r => {
    const d = new Date(r.date);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;

  const breakdown = { five: 0, four: 0, three: 0, two: 0, one: 0 };
  for (const r of reviews) {
    if (r.rating === 5) breakdown.five++;
    else if (r.rating === 4) breakdown.four++;
    else if (r.rating === 3) breakdown.three++;
    else if (r.rating === 2) breakdown.two++;
    else breakdown.one++;
  }

  res.json({
    accountId: params.data.accountId,
    averageRating: Math.round(avgRating * 10) / 10,
    totalReviews: reviews.length,
    reviewsThisMonth: thisMonth,
    responseRate: reviews.length > 0 ? Math.round((responded / reviews.length) * 100) : 0,
    starBreakdown: breakdown,
  });
});

export default router;
