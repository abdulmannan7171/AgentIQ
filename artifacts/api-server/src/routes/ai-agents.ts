import { Router, type IRouter } from "express";
import { db, voiceAgentsTable, conversationBotsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";

const router: IRouter = Router();

// ─────────────────────────────────────────────────────────────────────────────
// VOICE AI AGENTS
// ─────────────────────────────────────────────────────────────────────────────

router.get("/accounts/:accountId/voice-ai/agents", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const rows = await db.select().from(voiceAgentsTable)
    .where(eq(voiceAgentsTable.accountId, accountId))
    .orderBy(desc(voiceAgentsTable.createdAt));
  res.json(rows);
});

router.get("/accounts/:accountId/voice-ai/agents/:agentId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const agentId = parseInt(req.params.agentId);
  const [row] = await db.select().from(voiceAgentsTable)
    .where(and(eq(voiceAgentsTable.id, agentId), eq(voiceAgentsTable.accountId, accountId)));
  if (!row) { res.status(404).json({ error: "Agent not found" }); return; }
  res.json(row);
});

router.post("/accounts/:accountId/voice-ai/agents", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const {
    name = "Voice Assistant", voiceId = "alloy", language = "en",
    greetingScript, systemPrompt, fallbackBehavior = "transfer",
    fallbackNumber, maxCallDuration = 300, assignedPhoneNumbers = [],
    provider = "openai", providerAgentId,
  } = req.body;

  const [row] = await db.insert(voiceAgentsTable).values({
    accountId, name, voiceId, language,
    greetingScript: greetingScript ?? "Hello, thank you for calling. How can I help you today?",
    systemPrompt: systemPrompt ?? "You are a helpful customer service agent.",
    fallbackBehavior, fallbackNumber, maxCallDuration: Number(maxCallDuration),
    assignedPhoneNumbers, provider, providerAgentId, isActive: false,
  }).returning();
  res.status(201).json(row);
});

router.patch("/accounts/:accountId/voice-ai/agents/:agentId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const agentId = parseInt(req.params.agentId);
  if (isNaN(accountId) || isNaN(agentId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const allowed = ["name", "voiceId", "language", "greetingScript", "systemPrompt",
    "fallbackBehavior", "fallbackNumber", "maxCallDuration", "isActive",
    "assignedPhoneNumbers", "provider", "providerAgentId"];
  const updates: Record<string, any> = { updatedAt: new Date() };
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  const [row] = await db.update(voiceAgentsTable).set(updates)
    .where(and(eq(voiceAgentsTable.id, agentId), eq(voiceAgentsTable.accountId, accountId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Agent not found" }); return; }
  res.json(row);
});

router.delete("/accounts/:accountId/voice-ai/agents/:agentId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const agentId = parseInt(req.params.agentId);
  await db.delete(voiceAgentsTable)
    .where(and(eq(voiceAgentsTable.id, agentId), eq(voiceAgentsTable.accountId, accountId)));
  res.status(204).end();
});

// ─────────────────────────────────────────────────────────────────────────────
// CONVERSATION AI BOTS
// ─────────────────────────────────────────────────────────────────────────────

router.get("/accounts/:accountId/conversation-ai/bots", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const rows = await db.select().from(conversationBotsTable)
    .where(eq(conversationBotsTable.accountId, accountId))
    .orderBy(desc(conversationBotsTable.createdAt));
  res.json(rows);
});

router.get("/accounts/:accountId/conversation-ai/bots/:botId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const botId = parseInt(req.params.botId);
  const [row] = await db.select().from(conversationBotsTable)
    .where(and(eq(conversationBotsTable.id, botId), eq(conversationBotsTable.accountId, accountId)));
  if (!row) { res.status(404).json({ error: "Bot not found" }); return; }
  res.json(row);
});

router.post("/accounts/:accountId/conversation-ai/bots", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const {
    name = "AI Assistant", mode = "suggestive", channels = [], systemPrompt,
    knowledgeBase = [], responseDelay = 0, maxTokens = 500, temperature = 0.7,
    handoffTriggers = [], collectInfo = [], bookAppointments = false,
  } = req.body;

  const [row] = await db.insert(conversationBotsTable).values({
    accountId, name, mode, channels,
    systemPrompt: systemPrompt ?? "You are a helpful customer service assistant. Answer questions professionally and helpfully.",
    knowledgeBase, responseDelay: Number(responseDelay), maxTokens: Number(maxTokens),
    temperature: Number(temperature), handoffTriggers, collectInfo,
    bookAppointments: Boolean(bookAppointments), isActive: false,
  }).returning();
  res.status(201).json(row);
});

router.patch("/accounts/:accountId/conversation-ai/bots/:botId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const botId = parseInt(req.params.botId);
  if (isNaN(accountId) || isNaN(botId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const allowed = ["name", "mode", "channels", "systemPrompt", "knowledgeBase",
    "responseDelay", "maxTokens", "temperature", "handoffTriggers",
    "collectInfo", "bookAppointments", "isActive"];
  const updates: Record<string, any> = { updatedAt: new Date() };
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  const [row] = await db.update(conversationBotsTable).set(updates)
    .where(and(eq(conversationBotsTable.id, botId), eq(conversationBotsTable.accountId, accountId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Bot not found" }); return; }
  res.json(row);
});

router.post("/accounts/:accountId/conversation-ai/bots/:botId/knowledge-base", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const botId = parseInt(req.params.botId);
  const { type, content, label } = req.body;
  if (!type || !content) { res.status(400).json({ error: "type and content are required" }); return; }

  const [existing] = await db.select().from(conversationBotsTable)
    .where(and(eq(conversationBotsTable.id, botId), eq(conversationBotsTable.accountId, accountId)));
  if (!existing) { res.status(404).json({ error: "Bot not found" }); return; }

  const kb = Array.isArray(existing.knowledgeBase) ? existing.knowledgeBase as any[] : [];
  const newItem = { id: Date.now().toString(), type, content, label: label ?? content.slice(0, 60), addedAt: new Date().toISOString() };
  const [row] = await db.update(conversationBotsTable)
    .set({ knowledgeBase: [...kb, newItem], updatedAt: new Date() })
    .where(eq(conversationBotsTable.id, botId))
    .returning();
  res.json(row);
});

router.delete("/accounts/:accountId/conversation-ai/bots/:botId/knowledge-base/:itemId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const botId = parseInt(req.params.botId);
  const { itemId } = req.params;

  const [existing] = await db.select().from(conversationBotsTable)
    .where(and(eq(conversationBotsTable.id, botId), eq(conversationBotsTable.accountId, accountId)));
  if (!existing) { res.status(404).json({ error: "Bot not found" }); return; }

  const kb = (Array.isArray(existing.knowledgeBase) ? existing.knowledgeBase as any[] : [])
    .filter((item: any) => item.id !== itemId);
  const [row] = await db.update(conversationBotsTable)
    .set({ knowledgeBase: kb, updatedAt: new Date() })
    .where(eq(conversationBotsTable.id, botId))
    .returning();
  res.json(row);
});

router.delete("/accounts/:accountId/conversation-ai/bots/:botId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const botId = parseInt(req.params.botId);
  await db.delete(conversationBotsTable)
    .where(and(eq(conversationBotsTable.id, botId), eq(conversationBotsTable.accountId, accountId)));
  res.status(204).end();
});

export default router;
