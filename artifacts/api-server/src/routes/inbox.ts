import { Router, type IRouter } from "express";
import { db, conversationsTable, conversationMessagesTable, contactsTable } from "@workspace/db";
import { eq, and, desc, or, ilike, inArray } from "drizzle-orm";
import { sendSms, sendEmail } from "./integrations";

export const router: IRouter = Router();

// ── Helper: find or create conversation ──────────────────────────────────────
export async function getOrCreateConversation(
  accountId: number,
  contactId: number | null,
  channel: string,
  opts?: { contactName?: string; contactEmail?: string; contactPhone?: string; subject?: string }
): Promise<number> {
  if (contactId) {
    const existing = await db.select({ id: conversationsTable.id })
      .from(conversationsTable)
      .where(and(
        eq(conversationsTable.accountId, accountId),
        eq(conversationsTable.contactId, contactId),
        eq(conversationsTable.channel, channel)
      ))
      .limit(1);
    if (existing.length > 0) return existing[0].id;
  }

  // Fetch contact info if needed
  let contactName = opts?.contactName ?? "Unknown";
  let contactEmail = opts?.contactEmail ?? null;
  let contactPhone = opts?.contactPhone ?? null;

  if (contactId && !opts?.contactName) {
    const [c] = await db.select().from(contactsTable).where(eq(contactsTable.id, contactId));
    if (c) {
      contactName = c.name;
      contactEmail = c.email ?? null;
      contactPhone = c.phone ?? null;
    }
  }

  const [conv] = await db.insert(conversationsTable).values({
    accountId,
    contactId,
    contactName,
    contactEmail,
    contactPhone,
    channel,
    subject: opts?.subject,
    lastMessageAt: new Date(),
    lastMessagePreview: "",
  }).returning({ id: conversationsTable.id });

  return conv.id;
}

// ── Helper: log a message into conversation ───────────────────────────────────
export async function logConversationMessage(
  conversationId: number,
  direction: string,
  channel: string,
  content: string,
  opts?: { subject?: string; senderName?: string; isInternal?: boolean; status?: string }
) {
  await db.insert(conversationMessagesTable).values({
    conversationId,
    direction,
    channel,
    content,
    subject: opts?.subject,
    senderName: opts?.senderName ?? (direction === "outbound" ? "Agent" : "Contact"),
    isInternal: opts?.isInternal ?? false,
    status: opts?.status ?? "sent",
  });

  await db.update(conversationsTable)
    .set({
      lastMessageAt: new Date(),
      lastMessagePreview: content.slice(0, 120),
      isRead: direction === "outbound",
    })
    .where(eq(conversationsTable.id, conversationId));
}

// ── List conversations ────────────────────────────────────────────────────────
router.get("/accounts/:accountId/conversations", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }

  let convs = await db.select().from(conversationsTable)
    .where(eq(conversationsTable.accountId, accountId))
    .orderBy(desc(conversationsTable.lastMessageAt));

  const { search, channel, status, starred, unread, tags } = req.query as Record<string, string>;

  if (search) {
    const s = search.toLowerCase();
    convs = convs.filter(c =>
      c.contactName.toLowerCase().includes(s) ||
      c.lastMessagePreview.toLowerCase().includes(s) ||
      c.subject?.toLowerCase().includes(s)
    );
  }
  if (channel && channel !== "all") convs = convs.filter(c => c.channel === channel);
  if (status && status !== "all") convs = convs.filter(c => c.status === status);
  if (starred === "true") convs = convs.filter(c => c.isStarred);
  if (unread === "true") convs = convs.filter(c => !c.isRead);
  if (tags) {
    const tagList = tags.split(",").map(t => t.trim()).filter(Boolean);
    convs = convs.filter(c => tagList.some(t => c.tags.includes(t)));
  }

  res.json(convs);
});

// ── Get single conversation with messages ─────────────────────────────────────
router.get("/accounts/:accountId/conversations/:convId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const convId = parseInt(req.params.convId);
  if (isNaN(accountId) || isNaN(convId)) { res.status(400).json({ error: "Invalid params" }); return; }

  const [conv] = await db.select().from(conversationsTable)
    .where(and(eq(conversationsTable.id, convId), eq(conversationsTable.accountId, accountId)));
  if (!conv) { res.status(404).json({ error: "Conversation not found" }); return; }

  const messages = await db.select().from(conversationMessagesTable)
    .where(eq(conversationMessagesTable.conversationId, convId))
    .orderBy(conversationMessagesTable.createdAt);

  res.json({ ...conv, messages });
});

// ── Create a conversation (new thread) ────────────────────────────────────────
router.post("/accounts/:accountId/conversations", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const { contactId, channel, subject, firstMessage } = req.body;

  const convId = await getOrCreateConversation(accountId, contactId ? parseInt(contactId) : null, channel ?? "sms", { subject });
  const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, convId));

  if (firstMessage?.trim()) {
    await logConversationMessage(convId, "outbound", channel ?? "sms", firstMessage.trim(), { subject });
  }

  res.status(201).json(conv);
});

// ── Send a message in a conversation ─────────────────────────────────────────
router.post("/accounts/:accountId/conversations/:convId/messages", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const convId = parseInt(req.params.convId);
  if (isNaN(accountId) || isNaN(convId)) { res.status(400).json({ error: "Invalid params" }); return; }

  const [conv] = await db.select().from(conversationsTable)
    .where(and(eq(conversationsTable.id, convId), eq(conversationsTable.accountId, accountId)));
  if (!conv) { res.status(404).json({ error: "Conversation not found" }); return; }

  const { content, channel, subject, isInternal, senderName } = req.body as {
    content: string; channel?: string; subject?: string; isInternal?: boolean; senderName?: string;
  };

  if (!content?.trim()) { res.status(400).json({ error: "content is required" }); return; }

  const msgChannel = channel ?? conv.channel;
  let deliveryStatus = "sent";
  let deliveryNote = "";

  // Attempt real delivery
  if (!isInternal) {
    try {
      if (msgChannel === "sms" && conv.contactPhone) {
        const r = await sendSms(conv.contactPhone, content.trim());
        deliveryStatus = r.ok ? "delivered" : "failed";
        if (!r.ok) deliveryNote = r.error ?? "SMS failed";
      } else if (msgChannel === "email" && conv.contactEmail) {
        const r = await sendEmail(conv.contactEmail, subject ?? conv.subject ?? "(No subject)", content.trim());
        deliveryStatus = r.ok ? "delivered" : "failed";
        if (!r.ok) deliveryNote = r.error ?? "Email failed";
      }
    } catch (e: any) {
      deliveryStatus = "failed";
      deliveryNote = e?.message ?? "Delivery error";
    }
  }

  await logConversationMessage(convId, "outbound", msgChannel, content.trim(), {
    subject,
    senderName: senderName ?? "Agent",
    isInternal: isInternal ?? false,
    status: deliveryStatus,
  });

  const [msg] = await db.select().from(conversationMessagesTable)
    .where(eq(conversationMessagesTable.conversationId, convId))
    .orderBy(desc(conversationMessagesTable.createdAt))
    .limit(1);

  res.status(201).json({ ...msg, deliveryNote });
});

// ── Update conversation (star, read, status, assign, tags) ───────────────────
router.patch("/accounts/:accountId/conversations/:convId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const convId = parseInt(req.params.convId);
  if (isNaN(accountId) || isNaN(convId)) { res.status(400).json({ error: "Invalid params" }); return; }

  const allowedFields = ["isRead", "isStarred", "status", "assignedTo", "tags", "subject"];
  const updates: Record<string, unknown> = {};
  for (const k of allowedFields) {
    if (k in req.body) updates[k] = req.body[k];
  }

  if (Object.keys(updates).length === 0) { res.status(400).json({ error: "No fields to update" }); return; }

  const [updated] = await db.update(conversationsTable)
    .set(updates as any)
    .where(and(eq(conversationsTable.id, convId), eq(conversationsTable.accountId, accountId)))
    .returning();

  res.json(updated);
});

// ── Bulk actions on conversations ─────────────────────────────────────────────
router.post("/accounts/:accountId/conversations/bulk", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const { action, conversationIds } = req.body as { action: string; conversationIds: number[] };
  if (!Array.isArray(conversationIds) || conversationIds.length === 0) {
    res.status(400).json({ error: "conversationIds required" });
    return;
  }

  const ids = conversationIds.map(Number).filter(n => !isNaN(n));

  switch (action) {
    case "mark_read":
      await db.update(conversationsTable).set({ isRead: true }).where(and(eq(conversationsTable.accountId, accountId), inArray(conversationsTable.id, ids)));
      break;
    case "mark_unread":
      await db.update(conversationsTable).set({ isRead: false }).where(and(eq(conversationsTable.accountId, accountId), inArray(conversationsTable.id, ids)));
      break;
    case "star":
      await db.update(conversationsTable).set({ isStarred: true }).where(and(eq(conversationsTable.accountId, accountId), inArray(conversationsTable.id, ids)));
      break;
    case "unstar":
      await db.update(conversationsTable).set({ isStarred: false }).where(and(eq(conversationsTable.accountId, accountId), inArray(conversationsTable.id, ids)));
      break;
    case "close":
      await db.update(conversationsTable).set({ status: "closed" }).where(and(eq(conversationsTable.accountId, accountId), inArray(conversationsTable.id, ids)));
      break;
    case "reopen":
      await db.update(conversationsTable).set({ status: "open" }).where(and(eq(conversationsTable.accountId, accountId), inArray(conversationsTable.id, ids)));
      break;
    case "delete":
      await db.delete(conversationMessagesTable).where(inArray(conversationMessagesTable.conversationId, ids));
      await db.delete(conversationsTable).where(and(eq(conversationsTable.accountId, accountId), inArray(conversationsTable.id, ids)));
      break;
    default:
      res.status(400).json({ error: `Unknown action: ${action}` });
      return;
  }

  res.json({ success: true, affected: ids.length });
});

export default router;
