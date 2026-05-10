import { Router, type IRouter } from "express";
import { db, accountsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getPostSuggestions, generateCaption, rewriteCaption, suggestHashtags } from "../services/ai-social";

const router: IRouter = Router();

async function getAccount(accountId: number) {
  const [acc] = await db.select().from(accountsTable).where(eq(accountsTable.id, accountId));
  return acc;
}

// POST /accounts/:accountId/social/ai/suggestions
// Returns AI-generated post ideas based on niche/industry
router.post("/accounts/:accountId/social/ai/suggestions", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { platforms = [], count = 6 } = req.body;

  const account = await getAccount(accountId);
  const niche = account?.niche ?? "";

  const suggestions = getPostSuggestions(niche, platforms, Math.min(count, 12));
  res.json({ suggestions, niche, platforms });
});

// POST /accounts/:accountId/social/ai/generate-caption
// Generates a caption from a topic/idea
router.post("/accounts/:accountId/social/ai/generate-caption", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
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

  const result = generateCaption({ topic, niche, platform, tone, includeEmojis, includeHashtags, includeCallToAction });
  res.json(result);
});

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
