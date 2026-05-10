import { Router, type IRouter } from "express";
import { db, hashtagGroupsTable } from "@workspace/db";
import { eq, and, desc, sql } from "drizzle-orm";

const router: IRouter = Router();

// List hashtag groups for an account — default-first, then newest
router.get("/accounts/:accountId/hashtag-groups", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const rows = await db.select().from(hashtagGroupsTable)
    .where(eq(hashtagGroupsTable.accountId, accountId))
    .orderBy(desc(hashtagGroupsTable.isDefault), desc(hashtagGroupsTable.createdAt));
  res.json(rows);
});

// Create a hashtag group
router.post("/accounts/:accountId/hashtag-groups", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { name, hashtags = [], color = "#6366f1", platforms = [], isDefault = false } = req.body;
  if (!name?.trim()) { res.status(400).json({ error: "name is required" }); return; }
  if (!Array.isArray(hashtags)) { res.status(400).json({ error: "hashtags must be an array" }); return; }
  const limited = hashtags.slice(0, 30).map((h: string) => h.startsWith("#") ? h : `#${h}`);

  // Enforce single default: clear existing defaults first
  if (isDefault) {
    await db.update(hashtagGroupsTable)
      .set({ isDefault: false, updatedAt: new Date() })
      .where(and(eq(hashtagGroupsTable.accountId, accountId), eq(hashtagGroupsTable.isDefault, true)));
  }

  const [row] = await db.insert(hashtagGroupsTable).values({
    accountId,
    name: name.trim(),
    hashtags: limited,
    color,
    platforms: Array.isArray(platforms) ? platforms : [],
    isDefault: Boolean(isDefault),
  }).returning();
  res.status(201).json(row);
});

// Update a hashtag group
router.put("/accounts/:accountId/hashtag-groups/:id", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const id = parseInt(req.params.id);
  if (isNaN(accountId) || isNaN(id)) { res.status(400).json({ error: "Invalid ID" }); return; }
  const { name, hashtags, color, platforms, isDefault } = req.body;
  const updates: Record<string, any> = { updatedAt: new Date() };
  if (name !== undefined) updates.name = name.trim();
  if (hashtags !== undefined && Array.isArray(hashtags)) {
    updates.hashtags = hashtags.slice(0, 30).map((h: string) => h.startsWith("#") ? h : `#${h}`);
  }
  if (color !== undefined) updates.color = color;
  if (platforms !== undefined && Array.isArray(platforms)) updates.platforms = platforms;
  if (isDefault !== undefined) {
    updates.isDefault = Boolean(isDefault);
    // Enforce single default: clear other defaults first if setting this one
    if (Boolean(isDefault)) {
      await db.update(hashtagGroupsTable)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(and(
          eq(hashtagGroupsTable.accountId, accountId),
          eq(hashtagGroupsTable.isDefault, true),
          sql`${hashtagGroupsTable.id} != ${id}`
        ));
    }
  }
  const [row] = await db.update(hashtagGroupsTable).set(updates)
    .where(and(eq(hashtagGroupsTable.id, id), eq(hashtagGroupsTable.accountId, accountId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

// Delete a hashtag group
router.delete("/accounts/:accountId/hashtag-groups/:id", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const id = parseInt(req.params.id);
  if (isNaN(accountId) || isNaN(id)) { res.status(400).json({ error: "Invalid ID" }); return; }
  await db.delete(hashtagGroupsTable)
    .where(and(eq(hashtagGroupsTable.id, id), eq(hashtagGroupsTable.accountId, accountId)));
  res.status(204).end();
});

// POST /accounts/:accountId/hashtag-groups/:id/use
// Increments usageCount and updates lastUsedAt
router.post("/accounts/:accountId/hashtag-groups/:id/use", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const id = parseInt(req.params.id);
  if (isNaN(accountId) || isNaN(id)) { res.status(400).json({ error: "Invalid ID" }); return; }
  const [existing] = await db.select().from(hashtagGroupsTable)
    .where(and(eq(hashtagGroupsTable.id, id), eq(hashtagGroupsTable.accountId, accountId)));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  const [row] = await db.update(hashtagGroupsTable)
    .set({ usageCount: (existing.usageCount ?? 0) + 1, lastUsedAt: new Date(), updatedAt: new Date() })
    .where(eq(hashtagGroupsTable.id, id))
    .returning();
  res.json(row);
});

export default router;
