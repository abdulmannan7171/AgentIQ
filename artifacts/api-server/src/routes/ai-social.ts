import { Router, type IRouter } from "express";
import { db, accountsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getPostSuggestions, generateCaption, rewriteCaption, suggestHashtags, getSeasonalContext } from "../services/ai-social";

const router: IRouter = Router();

async function getAccount(accountId: number) {
  const [acc] = await db.select().from(accountsTable).where(eq(accountsTable.id, accountId));
  return acc;
}

// GET /accounts/:accountId/social/suggestions
// Primary planner-level suggestions endpoint — month-aware, seasonal, cached per account+month
router.get("/accounts/:accountId/social/suggestions", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const rawMonth = req.query.month !== undefined ? parseInt(req.query.month as string) : NaN;
  const rawCount = parseInt((req.query.count as string) ?? "");
  const count = Number.isFinite(rawCount) && rawCount > 0 ? Math.min(rawCount, 12) : 6;
  const monthIndex = Number.isFinite(rawMonth) ? Math.max(0, Math.min(11, rawMonth)) : new Date().getMonth();
  const VALID_PLATFORMS = new Set(["facebook", "instagram", "gbp", "linkedin", "tiktok", "youtube", "threads"]);
  const platformsParam = req.query.platforms
    ? (req.query.platforms as string).split(",").map(p => p.trim().toLowerCase()).filter(p => VALID_PLATFORMS.has(p))
    : [];

  const account = await getAccount(accountId);
  const niche = account?.niche ?? "";
  const businessName = account?.name ?? "";
  const city = account?.city ?? "";

  const cacheKey = `${accountId}:${monthIndex}`;
  const suggestions = getPostSuggestions(niche, platformsParam, count, monthIndex, cacheKey);
  const { month: monthName, topics: seasonalTopics } = getSeasonalContext(niche, monthIndex);

  res.json({
    suggestions,
    meta: {
      niche,
      businessName,
      city,
      monthIndex,
      monthName,
      seasonalTopics,
      count: suggestions.length,
    },
  });
});

// POST /accounts/:accountId/social/ai/suggestions
// (kept for backward compatibility with composer Ideas tab)
router.post("/accounts/:accountId/social/ai/suggestions", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { platforms = [], count = 6, month } = req.body;

  const account = await getAccount(accountId);
  const niche = account?.niche ?? "";
  const monthIndex = (month !== undefined && !isNaN(parseInt(month))) ? parseInt(month) : new Date().getMonth();

  const suggestions = getPostSuggestions(niche, platforms, Math.min(count, 12), monthIndex);
  res.json({ suggestions, niche, platforms });
});

// POST /accounts/:accountId/social/generate-caption  (canonical)
// POST /accounts/:accountId/social/ai/generate-caption (legacy alias)
async function handleGenerateCaption(req: import("express").Request, res: import("express").Response): Promise<void> {
  const accountId = parseInt(req.params.accountId as string);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const {
    topic = "",
    platform = "instagram",
    tone = "professional",
    includeEmojis = true,
    includeHashtags = true,
    includeCallToAction = true,
  } = req.body;

  if (!topic.trim()) { res.status(400).json({ error: "topic is required" }); return; }

  const account = await getAccount(accountId);
  const niche = account?.niche ?? "";
  const businessName = account?.name ?? "";
  const city = account?.city ?? "";

  const result = generateCaption({ topic, niche, platform, tone, includeEmojis, includeHashtags, includeCallToAction, businessName, city });
  res.json(result);
}

router.post("/accounts/:accountId/social/generate-caption", handleGenerateCaption);
router.post("/accounts/:accountId/social/ai/generate-caption", handleGenerateCaption);

// POST /accounts/:accountId/social/ai/rewrite
// Rewrites an existing caption with a new tone
router.post("/accounts/:accountId/social/ai/rewrite", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { originalCaption = "", tone = "professional", platform = "instagram" } = req.body;

  if (!originalCaption.trim()) { res.status(400).json({ error: "originalCaption is required" }); return; }

  const rewritten = rewriteCaption({ originalCaption, tone, platform });
  res.json({ caption: rewritten });
});

// POST /accounts/:accountId/social/ai/hashtags
// Suggests hashtags based on niche and topic
router.post("/accounts/:accountId/social/ai/hashtags", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { platforms = [], topic = "" } = req.body;

  const account = await getAccount(accountId);
  const niche = account?.niche ?? "";

  const hashtags = suggestHashtags(niche, platforms, topic);
  res.json({ hashtags });
});

export default router;
