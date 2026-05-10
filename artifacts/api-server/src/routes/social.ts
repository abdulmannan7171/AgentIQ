import { Router, type IRouter } from "express";
import { db, socialConnectionsTable, socialPostsTable } from "@workspace/db";
import { eq, and, desc, sql } from "drizzle-orm";

const router: IRouter = Router();

// ─── Social Connections ───────────────────────────────────────────────────────

router.get("/accounts/:accountId/social/connections", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const rows = await db.select().from(socialConnectionsTable)
    .where(eq(socialConnectionsTable.accountId, accountId))
    .orderBy(socialConnectionsTable.platform);
  res.json(rows);
});

router.post("/accounts/:accountId/social/connections/:platform/connect", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const { platform } = req.params;
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { pageName, pageId } = req.body;
  const [existing] = await db.select().from(socialConnectionsTable)
    .where(and(eq(socialConnectionsTable.accountId, accountId), eq(socialConnectionsTable.platform, platform)));
  if (existing) {
    const [updated] = await db.update(socialConnectionsTable)
      .set({ isConnected: true, connectedAt: new Date(), pageName: pageName || existing.pageName, pageId: pageId || existing.pageId })
      .where(eq(socialConnectionsTable.id, existing.id))
      .returning();
    res.json(updated);
  } else {
    const [row] = await db.insert(socialConnectionsTable).values({
      accountId, platform, isConnected: true, connectedAt: new Date(), pageName, pageId,
    }).returning();
    res.json(row);
  }
});

router.post("/accounts/:accountId/social/connections/:platform/disconnect", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const { platform } = req.params;
  await db.update(socialConnectionsTable)
    .set({ isConnected: false, connectedAt: null })
    .where(and(eq(socialConnectionsTable.accountId, accountId), eq(socialConnectionsTable.platform, platform)));
  res.json({ success: true });
});

// ─── Social Posts ─────────────────────────────────────────────────────────────

router.get("/accounts/:accountId/social/posts", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { status, platform, month, postType } = req.query as Record<string, string>;

  let query: any = db.select().from(socialPostsTable)
    .where(eq(socialPostsTable.accountId, accountId))
    .orderBy(desc(socialPostsTable.scheduledAt));

  const rows = await db.select().from(socialPostsTable)
    .where(eq(socialPostsTable.accountId, accountId))
    .orderBy(desc(socialPostsTable.createdAt));

  let filtered = rows;
  if (status && status !== "all") filtered = filtered.filter(r => r.status === status);
  if (postType && postType !== "all") filtered = filtered.filter(r => r.postType === postType);
  if (platform && platform !== "all") filtered = filtered.filter(r => (r.platforms as string[]).includes(platform));
  if (month) {
    const [year, mon] = month.split("-").map(Number);
    filtered = filtered.filter(r => {
      if (!r.scheduledAt) return r.status === "draft";
      const d = new Date(r.scheduledAt);
      return d.getFullYear() === year && d.getMonth() + 1 === mon;
    });
  }

  res.json(filtered);
});

router.post("/accounts/:accountId/social/posts", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { content, platforms, mediaUrls, scheduledAt, status, postType, recurrence, rssUrl } = req.body;
  if (!content || !content.trim()) { res.status(400).json({ error: "content is required" }); return; }
  const [row] = await db.insert(socialPostsTable).values({
    accountId,
    content: content.trim(),
    platforms: Array.isArray(platforms) ? platforms : [],
    mediaUrls: Array.isArray(mediaUrls) ? mediaUrls : [],
    scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
    status: ["draft", "scheduled", "pending_approval"].includes(status) ? status : scheduledAt ? "scheduled" : "draft",
    postType: ["standard", "recurring", "evergreen", "rss"].includes(postType) ? postType : "standard",
    recurrence: recurrence || null,
    rssUrl: rssUrl || null,
  }).returning();
  res.status(201).json(row);
});

router.patch("/accounts/:accountId/social/posts/:postId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const postId = parseInt(req.params.postId);
  if (isNaN(accountId) || isNaN(postId)) { res.status(400).json({ error: "Invalid id" }); return; }
  const updates: Record<string, any> = {};
  const { content, platforms, mediaUrls, scheduledAt, status, postType, recurrence, rssUrl } = req.body;
  if (content !== undefined) updates.content = content.trim();
  if (platforms !== undefined) updates.platforms = platforms;
  if (mediaUrls !== undefined) updates.mediaUrls = mediaUrls;
  if (scheduledAt !== undefined) updates.scheduledAt = scheduledAt ? new Date(scheduledAt) : null;
  if (status !== undefined) {
    updates.status = status;
    if (status === "published") updates.publishedAt = new Date();
  }
  if (postType !== undefined) updates.postType = postType;
  if (recurrence !== undefined) updates.recurrence = recurrence;
  if (rssUrl !== undefined) updates.rssUrl = rssUrl;
  const [row] = await db.update(socialPostsTable).set(updates)
    .where(and(eq(socialPostsTable.id, postId), eq(socialPostsTable.accountId, accountId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Post not found" }); return; }
  res.json(row);
});

router.delete("/accounts/:accountId/social/posts/:postId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const postId = parseInt(req.params.postId);
  await db.delete(socialPostsTable)
    .where(and(eq(socialPostsTable.id, postId), eq(socialPostsTable.accountId, accountId)));
  res.json({ success: true });
});

// Bulk CSV import
router.post("/accounts/:accountId/social/posts/bulk", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { posts } = req.body;
  if (!Array.isArray(posts) || posts.length === 0) { res.status(400).json({ error: "posts array is required" }); return; }
  const values = posts.map((p: any) => ({
    accountId,
    content: String(p.content || "").trim(),
    platforms: Array.isArray(p.platforms) ? p.platforms : [],
    mediaUrls: [],
    scheduledAt: p.scheduledAt ? new Date(p.scheduledAt) : null,
    status: p.scheduledAt ? "scheduled" as const : "draft" as const,
    postType: "standard" as const,
  })).filter(p => p.content.length > 0);
  const rows = await db.insert(socialPostsTable).values(values).returning();
  res.status(201).json(rows);
});

export default router;
