import { Router, type IRouter } from "express";
import { db, flowsTable, flowStepsTable, flowContactsTable, contactsTable, flowExecutionsTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import { executeSteps } from "../lib/flowExecutor";

const router: IRouter = Router();

router.get("/accounts/:accountId/flows", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const flows = await db.select().from(flowsTable).where(eq(flowsTable.accountId, accountId));
  res.json(flows);
});

router.patch("/accounts/:accountId/flows/:flowId/toggle", async (req, res): Promise<void> => {
  const flowId = parseInt(req.params.flowId);
  if (isNaN(flowId)) { res.status(400).json({ error: "Invalid flowId" }); return; }
  const [flow] = await db.select().from(flowsTable).where(eq(flowsTable.id, flowId));
  if (!flow) { res.status(404).json({ error: "Flow not found" }); return; }
  const [updated] = await db.update(flowsTable).set({ isActive: !flow.isActive }).where(eq(flowsTable.id, flowId)).returning();
  res.json(updated);
});

router.get("/flows", async (_req, res): Promise<void> => {
  const flows = await db.select().from(flowsTable);
  res.json(flows);
});

router.post("/flows", async (req, res): Promise<void> => {
  const { name, accountId } = req.body as { name: string; accountId: number };
  if (!name || !accountId) { res.status(400).json({ error: "name and accountId required" }); return; }
  const [flow] = await db.insert(flowsTable).values({
    name,
    accountId,
    description: "",
    isActive: false,
    triggersThisMonth: 0,
    category: "custom",
    nicheSpecific: false,
  }).returning();
  res.status(201).json(flow);
});

router.patch("/flows/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const updates: Partial<{ name: string; isActive: boolean; description: string; updatedAt: Date }> = {};
  if (req.body.name !== undefined) updates.name = req.body.name;
  if (req.body.isActive !== undefined) updates.isActive = req.body.isActive;
  if (req.body.description !== undefined) updates.description = req.body.description;
  updates.updatedAt = new Date();
  const [flow] = await db.update(flowsTable).set(updates).where(eq(flowsTable.id, id)).returning();
  if (!flow) { res.status(404).json({ error: "Flow not found" }); return; }
  res.json(flow);
});

router.delete("/flows/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(flowStepsTable).where(eq(flowStepsTable.flowId, id));
  await db.delete(flowContactsTable).where(eq(flowContactsTable.flowId, id));
  await db.delete(flowsTable).where(eq(flowsTable.id, id));
  res.json({ ok: true });
});

router.get("/flows/:id/contacts", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const rows = await db.select({
    id: flowContactsTable.id,
    flowId: flowContactsTable.flowId,
    contactId: flowContactsTable.contactId,
    status: flowContactsTable.status,
    enrolledAt: flowContactsTable.enrolledAt,
    contactName: contactsTable.name,
    contactEmail: contactsTable.email,
    contactPhone: contactsTable.phone,
  })
    .from(flowContactsTable)
    .leftJoin(contactsTable, eq(flowContactsTable.contactId, contactsTable.id))
    .where(eq(flowContactsTable.flowId, id))
    .orderBy(flowContactsTable.enrolledAt);
  res.json(rows);
});

router.get("/flows/:id/executions", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const rows = await db.select({
    id: flowExecutionsTable.id,
    flowId: flowExecutionsTable.flowId,
    contactId: flowExecutionsTable.contactId,
    status: flowExecutionsTable.status,
    resumeAt: flowExecutionsTable.resumeAt,
    createdAt: flowExecutionsTable.createdAt,
    completedResults: flowExecutionsTable.completedResults,
    contactName: contactsTable.name,
    contactEmail: contactsTable.email,
  })
    .from(flowExecutionsTable)
    .leftJoin(contactsTable, eq(flowExecutionsTable.contactId, contactsTable.id))
    .where(eq(flowExecutionsTable.flowId, id))
    .orderBy(flowExecutionsTable.createdAt);
  res.json(rows);
});

router.get("/flows/:id/steps", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const steps = await db.select().from(flowStepsTable).where(eq(flowStepsTable.flowId, id));
  steps.sort((a, b) => a.stepOrder - b.stepOrder);
  res.json(steps);
});

router.post("/flows/:id/steps", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const steps = req.body as Array<{ type: string; config: Record<string, string>; stepOrder: number }>;
  if (!Array.isArray(steps)) { res.status(400).json({ error: "steps must be an array" }); return; }
  await db.delete(flowStepsTable).where(eq(flowStepsTable.flowId, id));
  if (steps.length > 0) {
    await db.insert(flowStepsTable).values(
      steps.map((s, i) => ({ flowId: id, type: s.type, configJson: JSON.stringify(s.config ?? {}), stepOrder: s.stepOrder ?? i }))
    );
  }
  const saved = await db.select().from(flowStepsTable).where(eq(flowStepsTable.flowId, id));
  saved.sort((a, b) => a.stepOrder - b.stepOrder);
  res.json(saved);
});

router.post("/flows/:id/enroll", async (req, res): Promise<void> => {
  const flowId = parseInt(req.params.id);
  if (isNaN(flowId)) { res.status(400).json({ error: "Invalid flowId" }); return; }
  const { contactIds } = req.body as { contactIds: number[] };
  if (!Array.isArray(contactIds) || contactIds.length === 0) {
    res.status(400).json({ error: "contactIds must be a non-empty array" });
    return;
  }

  try {
    const [flow] = await db.select().from(flowsTable).where(eq(flowsTable.id, flowId));
    if (!flow) { res.status(404).json({ error: "Flow not found" }); return; }

    const steps = await db.select().from(flowStepsTable).where(eq(flowStepsTable.flowId, flowId));
    steps.sort((a, b) => a.stepOrder - b.stepOrder);

    const contacts = await db.select().from(contactsTable).where(inArray(contactsTable.id, contactIds));

    await db.insert(flowContactsTable).values(
      contactIds.map(cId => ({ flowId, contactId: cId, status: "running" }))
    );

    const results: Array<{ contactId: number; status: "completed" | "queued"; steps: Array<{ type: string; ok: boolean; error?: string; note?: string }> }> = [];

    for (const contact of contacts) {
      const outcome = await executeSteps(steps, contact as any, 0, []);

      if (outcome.status === "completed") {
        results.push({ contactId: contact.id, status: "completed", steps: outcome.results });
      } else {
        await db.insert(flowExecutionsTable).values({
          flowId,
          contactId: contact.id,
          resumeStepIndex: outcome.resumeStepIndex,
          resumeAt: outcome.resumeAt,
          status: "pending",
          completedResults: outcome.results as any,
        });
        results.push({ contactId: contact.id, status: "queued", steps: outcome.results });
      }
    }

    await db.update(flowsTable).set({ triggersThisMonth: (flow.triggersThisMonth ?? 0) + contactIds.length }).where(eq(flowsTable.id, flowId));
    const allDone = results.every(r => r.status === "completed");
    await db.update(flowContactsTable)
      .set({ status: allDone ? "completed" : "running" })
      .where(eq(flowContactsTable.flowId, flowId));

    const hasQueued = results.some(r => r.status === "queued");
    res.status(hasQueued ? 202 : 200).json({ ok: true, enrolled: contactIds.length, results });
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Enrollment failed" });
  }
});

// ─── Inbound Webhook Trigger ──────────────────────────────────────────────────

router.post("/flows/:id/inbound-trigger", async (req, res): Promise<void> => {
  try {
    const flowId = parseInt(req.params.id);
    if (isNaN(flowId)) { res.status(400).json({ error: "Invalid flowId" }); return; }

    const [flow] = await db.select().from(flowsTable).where(eq(flowsTable.id, flowId));
    if (!flow) { res.status(404).json({ error: "Flow not found" }); return; }

    // Store payload regardless of active state (so UI can preview it)
    const payload: Record<string, unknown> = (req.body && typeof req.body === "object") ? req.body : {};
    const now = new Date();
    const requestId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const existingHistory = Array.isArray(flow.webhookHistory) ? (flow.webhookHistory as any[]) : [];
    const newEntry = { id: requestId, body: payload, receivedAt: now.toISOString() };
    const updatedHistory = [newEntry, ...existingHistory].slice(0, 10);
    await db.update(flowsTable)
      .set({ lastWebhookPayload: payload as any, lastWebhookReceivedAt: now, webhookHistory: updatedHistory as any })
      .where(eq(flowsTable.id, flowId));

    if (!flow.isActive) {
      res.json({ ok: true, note: "Payload stored. Flow is inactive — activate it to run actions." });
      return;
    }

    // Resolve contact from payload: try contactId → email → name+phone → create anonymous
    const payloadEmail = String(payload.email ?? payload.customer_email ?? payload.contact_email ?? "").trim();
    const payloadPhone = String(payload.phone ?? payload.contact_phone ?? "").trim();
    const payloadName  = String(payload.name ?? payload.contact_name ?? payload.customer_name ?? "Webhook Contact").trim();
    let resolvedContactId: number | undefined = payload.contactId ? parseInt(String(payload.contactId)) : undefined;

    if (!resolvedContactId && payloadEmail) {
      const [found] = await db.select({ id: contactsTable.id })
        .from(contactsTable)
        .where(eq(contactsTable.email, payloadEmail));
      resolvedContactId = found?.id;
    }

    // Create a new contact if still unresolved and we have enough info
    if (!resolvedContactId && (payloadEmail || payloadPhone || payloadName !== "Webhook Contact")) {
      const [created] = await db.insert(contactsTable).values({
        accountId: flow.accountId,
        name: payloadName,
        email: payloadEmail || null,
        phone: payloadPhone || null,
        source: "Webhook",
        tags: [],
        customFieldValues: {},
        lastContact: new Date(),
      }).returning({ id: contactsTable.id });
      resolvedContactId = created?.id;
    }

    const contact = resolvedContactId
      ? (await db.select().from(contactsTable).where(eq(contactsTable.id, resolvedContactId)))[0]
      : null;

    // Stub contact for flows that don't map to a real contact
    const contactStub = contact ?? {
      id: 0, accountId: flow.accountId, name: payloadName,
      email: payloadEmail || null, phone: payloadPhone || null,
      tags: [], score: null, address: null,
    };

    const steps = await db.select().from(flowStepsTable).where(eq(flowStepsTable.flowId, flowId));
    steps.sort((a, b) => a.stepOrder - b.stepOrder);

    if (resolvedContactId) {
      await db.insert(flowContactsTable).values({ flowId, contactId: resolvedContactId, status: "running" });
    }

    const outcome = await executeSteps(steps, contactStub as any, 0, [], payload);

    if (outcome.status === "completed") {
      if (resolvedContactId) {
        await db.update(flowContactsTable).set({ status: "completed" }).where(eq(flowContactsTable.flowId, flowId));
      }
      res.json({ status: "completed", results: outcome.results });
    } else {
      if (resolvedContactId) {
        await db.insert(flowExecutionsTable).values({
          flowId,
          contactId: resolvedContactId,
          resumeStepIndex: outcome.resumeStepIndex,
          resumeAt: outcome.resumeAt,
          status: "pending",
          completedResults: outcome.results as any,
        });
      }
      res.status(202).json({ status: "queued", resumeAt: outcome.resumeAt });
    }

    await db.update(flowsTable)
      .set({ triggersThisMonth: (flow.triggersThisMonth ?? 0) + 1 })
      .where(eq(flowsTable.id, flowId));
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Trigger failed" });
  }
});

// ─── Get last webhook payload ─────────────────────────────────────────────────

router.get("/flows/:id/last-webhook", async (req, res): Promise<void> => {
  const flowId = parseInt(req.params.id);
  if (isNaN(flowId)) { res.status(400).json({ error: "Invalid flowId" }); return; }
  const [flow] = await db.select({
    lastWebhookPayload: flowsTable.lastWebhookPayload,
    lastWebhookReceivedAt: flowsTable.lastWebhookReceivedAt,
  }).from(flowsTable).where(eq(flowsTable.id, flowId));
  if (!flow) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ payload: flow.lastWebhookPayload ?? null, receivedAt: flow.lastWebhookReceivedAt ?? null });
});

// ─── Get webhook request history ─────────────────────────────────────────────

router.get("/flows/:id/webhook-history", async (req, res): Promise<void> => {
  const flowId = parseInt(req.params.id);
  if (isNaN(flowId)) { res.status(400).json({ error: "Invalid flowId" }); return; }
  const [flow] = await db.select({
    webhookHistory: flowsTable.webhookHistory,
  }).from(flowsTable).where(eq(flowsTable.id, flowId));
  if (!flow) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ history: Array.isArray(flow.webhookHistory) ? flow.webhookHistory : [] });
});

export default router;

