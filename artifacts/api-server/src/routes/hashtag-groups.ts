import { Router, type IRouter } from "express";
import { db, hashtagGroupsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { sql } from "drizzle-orm";

const router: IRouter = Router();

// List hashtag groups for an account
router.get("/accounts/:accountId/hashtag-groups", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const rows = await db.select().from(hashtagGroupsTable)
    .where(eq(hashtagGroupsTable.accountId, accountId));
  res.json(rows);
});

// Create a hashtag group
router.post("/accounts/:accountId/hashtag-groups", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { name, hashtags = [] } = req.body;
  if (!name?.trim()) { res.status(400).json({ error: "name is required" }); return; }
  if (!Array.isArray(hashtags)) { res.status(400).json({ error: "hashtags must be an array" }); return; }
  const limited = hashtags.slice(0, 30).map((h: string) => h.startsWith("#") ? h : `#${h}`);
  const [row] = await db.insert(hashtagGroupsTable).values({
    accountId, name: name.trim(), hashtags: limited,
  }).returning();
  res.status(201).json(row);
});

// Update a hashtag group
router.put("/accounts/:accountId/hashtag-groups/:id", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const id = parseInt(req.params.id);
  if (isNaN(accountId) || isNaN(id)) { res.status(400).json({ error: "Invalid ID" }); return; }
  const { name, hashtags } = req.body;
  const updates: Record<string, any> = { updatedAt: new Date() };
  if (name !== undefined) updates.name = name.trim();
  if (hashtags !== undefined && Array.isArray(hashtags)) {
    updates.hashtags = hashtags.slice(0, 30).map((h: string) => h.startsWith("#") ? h : `#${h}`);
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

export default router;
