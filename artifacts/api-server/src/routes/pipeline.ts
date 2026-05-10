import { Router, type IRouter } from "express";
import { db, dealsTable, pipelinesTable } from "@workspace/db";
import { eq, and, asc, desc, ilike, or, sql } from "drizzle-orm";
import { fireTrigger } from "../lib/triggerFlows";

const router: IRouter = Router();

// ─── Pipelines ────────────────────────────────────────────────────────────────

router.get("/accounts/:accountId/pipelines", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const rows = await db.select().from(pipelinesTable)
    .where(eq(pipelinesTable.accountId, accountId))
    .orderBy(desc(pipelinesTable.isDefault), asc(pipelinesTable.createdAt));
  res.json(rows);
});

router.post("/accounts/:accountId/pipelines", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { name, stages, isDefault } = req.body;
  if (!name || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ error: "name is required" }); return;
  }
  if (isDefault) {
    await db.update(pipelinesTable).set({ isDefault: false }).where(eq(pipelinesTable.accountId, accountId));
  }
  const [row] = await db.insert(pipelinesTable).values({
    accountId,
    name: name.trim(),
    stages: Array.isArray(stages) ? stages : [],
    isDefault: Boolean(isDefault),
  }).returning();
  res.status(201).json(row);
});

router.patch("/accounts/:accountId/pipelines/:pipelineId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const pipelineId = parseInt(req.params.pipelineId);
  if (isNaN(accountId) || isNaN(pipelineId)) { res.status(400).json({ error: "Invalid id" }); return; }
  const updates: Record<string, any> = {};
  if (req.body.name !== undefined) updates.name = String(req.body.name).trim();
  if (req.body.stages !== undefined) updates.stages = req.body.stages;
  if (req.body.isDefault !== undefined) {
    if (req.body.isDefault) {
      await db.update(pipelinesTable).set({ isDefault: false }).where(eq(pipelinesTable.accountId, accountId));
    }
    updates.isDefault = Boolean(req.body.isDefault);
  }
  const [row] = await db.update(pipelinesTable).set(updates)
    .where(and(eq(pipelinesTable.id, pipelineId), eq(pipelinesTable.accountId, accountId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Pipeline not found" }); return; }
  res.json(row);
});

router.delete("/accounts/:accountId/pipelines/:pipelineId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const pipelineId = parseInt(req.params.pipelineId);
  await db.delete(dealsTable).where(and(eq(dealsTable.pipelineId, pipelineId), eq(dealsTable.accountId, accountId)));
  await db.delete(pipelinesTable).where(and(eq(pipelinesTable.id, pipelineId), eq(pipelinesTable.accountId, accountId)));
  res.json({ success: true });
});

// ─── Opportunities (Deals) ────────────────────────────────────────────────────

router.get("/accounts/:accountId/opportunities", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { pipelineId, stage, status, search, assignedTo } = req.query as Record<string, string>;

  const conditions: any[] = [eq(dealsTable.accountId, accountId)];
  if (pipelineId && pipelineId !== "all") conditions.push(eq(dealsTable.pipelineId, parseInt(pipelineId)));
  if (stage && stage !== "all") conditions.push(eq(dealsTable.stage, stage));
  if (status && status !== "all") conditions.push(eq(dealsTable.status, status));
  if (assignedTo && assignedTo !== "all") conditions.push(eq(dealsTable.assignedTo, assignedTo));
  if (search) {
    conditions.push(or(
      ilike(dealsTable.title, `%${search}%`),
      ilike(dealsTable.contactName, `%${search}%`),
    ));
  }

  const rows = await db.select().from(dealsTable)
    .where(and(...conditions))
    .orderBy(desc(dealsTable.createdAt));
  res.json(rows);
});

router.post("/accounts/:accountId/opportunities", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { pipelineId, contactId, contactName, title, stage, value, status, source, assignedTo, notes } = req.body;
  if (!contactName || !title || !stage) {
    res.status(400).json({ error: "contactName, title, and stage are required" }); return;
  }
  const [row] = await db.insert(dealsTable).values({
    accountId,
    pipelineId: pipelineId ? parseInt(pipelineId) : null,
    contactId: contactId ? parseInt(contactId) : null,
    contactName: String(contactName).trim(),
    title: String(title).trim(),
    stage: String(stage),
    status: ["open", "won", "lost"].includes(status) ? status : "open",
    value: typeof value === "number" ? value : parseFloat(value) || 0,
    source: source || null,
    assignedTo: assignedTo || null,
    notes: notes || null,
    tags: [],
    daysInStage: 0,
    stageEnteredAt: new Date(),
  }).returning();
  res.status(201).json(row);
});

router.patch("/accounts/:accountId/opportunities/:dealId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const dealId = parseInt(req.params.dealId);
  if (isNaN(accountId) || isNaN(dealId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const updates: Record<string, any> = {};
  const { pipelineId, stage, status, value, source, assignedTo, notes, lostReason, title, contactName, tags } = req.body;
  if (title !== undefined) updates.title = String(title).trim();
  if (contactName !== undefined) updates.contactName = String(contactName).trim();
  if (pipelineId !== undefined) updates.pipelineId = pipelineId ? parseInt(pipelineId) : null;
  let oldStage: string | undefined;
  let oldStatus: string | undefined;
  if (stage !== undefined || status !== undefined) {
    // Fetch old deal to detect changes
    const [old] = await db.select().from(dealsTable).where(eq(dealsTable.id, dealId));
    if (old) { oldStage = old.stage as string; oldStatus = old.status as string; }
    if (stage !== undefined) {
      updates.stage = stage;
      if (old && old.stage !== stage) updates.stageEnteredAt = new Date();
    }
  }
  if (status !== undefined && ["open", "won", "lost", "abandoned"].includes(status)) {
    updates.status = status;
    if (status === "won" || status === "lost") updates.closedAt = new Date();
    if (status === "open" || status === "abandoned") updates.closedAt = null;
  }
  if (value !== undefined) updates.value = parseFloat(value) || 0;
  if (source !== undefined) updates.source = source;
  if (assignedTo !== undefined) updates.assignedTo = assignedTo;
  if (notes !== undefined) updates.notes = notes;
  if (lostReason !== undefined) updates.lostReason = lostReason;
  if (tags !== undefined) updates.tags = tags;

  const [row] = await db.update(dealsTable).set(updates)
    .where(and(eq(dealsTable.id, dealId), eq(dealsTable.accountId, accountId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Deal not found" }); return; }

  // Fire automation trigger when stage or status changes
  const stageChanged = stage !== undefined && oldStage !== undefined && oldStage !== String(row.stage);
  const statusChanged = status !== undefined && oldStatus !== undefined && oldStatus !== String(row.status);
  if ((stageChanged || statusChanged) && row.contactId) {
    fireTrigger(accountId, "trigger_pipeline_stage", row.contactId, {
      toStage: String(row.stage ?? ""),
      pipelineId: String(row.pipelineId ?? ""),
      status: String(row.status ?? ""),
    }).catch(() => {});
  }

  res.json(row);
});

router.delete("/accounts/:accountId/opportunities/:dealId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const dealId = parseInt(req.params.dealId);
  await db.delete(dealsTable).where(and(eq(dealsTable.id, dealId), eq(dealsTable.accountId, accountId)));
  res.json({ success: true });
});

// ─── Legacy pipeline endpoint (backward compat) ───────────────────────────────

router.get("/accounts/:accountId/pipeline", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const [pipeline] = await db.select().from(pipelinesTable)
    .where(and(eq(pipelinesTable.accountId, accountId), eq(pipelinesTable.isDefault, true)));

  if (!pipeline) { res.json({ stages: [], totalValue: 0 }); return; }

  const stages = (pipeline.stages as any[]) || [];
  const deals = await db.select().from(dealsTable)
    .where(and(eq(dealsTable.accountId, accountId), eq(dealsTable.pipelineId, pipeline.id)));

  const stageMap = stages.map((s: any) => ({ id: s.id, name: s.name, deals: deals.filter(d => d.stage === s.id) }));
  res.json({ accountId, stages: stageMap, totalValue: deals.reduce((sum, d) => sum + (d.value ?? 0), 0) });
});

export default router;
