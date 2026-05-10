import { Router, type IRouter } from "express";
import { db, contactsTable, smartListsTable } from "@workspace/db";
import { eq, and, ilike, or, inArray, sql } from "drizzle-orm";
import { fireTrigger } from "../lib/triggerFlows";

const router: IRouter = Router();

// ── List distinct contact tags for an account ─────────────────────────────────
router.get("/accounts/:accountId/tags", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const rows = await db
    .select({ tags: contactsTable.tags })
    .from(contactsTable)
    .where(eq(contactsTable.accountId, accountId));
  const tagSet = new Set<string>();
  for (const { tags } of rows) {
    for (const tag of tags ?? []) tagSet.add(tag);
  }
  res.json([...tagSet].sort());
});

// ── List contacts (with search + filter) ─────────────────────────────────────
router.get("/accounts/:accountId/contacts", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const { search, score, source, tags, city, state, country } = req.query as Record<string, string>;

  let contacts = await db.select().from(contactsTable).where(eq(contactsTable.accountId, accountId));

  // Filter in JS for flexibility (small datasets per account)
  if (search) {
    const s = search.toLowerCase();
    contacts = contacts.filter(c =>
      c.name?.toLowerCase().includes(s) ||
      c.email?.toLowerCase().includes(s) ||
      c.phone?.toLowerCase().includes(s) ||
      c.businessName?.toLowerCase().includes(s)
    );
  }
  if (score) contacts = contacts.filter(c => c.score === score);
  if (source) contacts = contacts.filter(c => c.source === source);
  if (city) contacts = contacts.filter(c => c.city?.toLowerCase().includes(city.toLowerCase()));
  if (state) contacts = contacts.filter(c => c.state?.toLowerCase() === state.toLowerCase());
  if (country) contacts = contacts.filter(c => c.country?.toLowerCase() === country.toLowerCase());
  if (tags) {
    const tagList = tags.split(",").map(t => t.trim()).filter(Boolean);
    contacts = contacts.filter(c => tagList.some(t => c.tags?.includes(t)));
  }

  res.json(contacts);
});

// ── Get single contact ────────────────────────────────────────────────────────
router.get("/accounts/:accountId/contacts/:contactId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const contactId = parseInt(req.params.contactId);
  if (isNaN(accountId) || isNaN(contactId)) { res.status(400).json({ error: "Invalid params" }); return; }

  const [contact] = await db.select().from(contactsTable)
    .where(and(eq(contactsTable.id, contactId), eq(contactsTable.accountId, accountId)));
  if (!contact) { res.status(404).json({ error: "Contact not found" }); return; }
  res.json(contact);
});

// ── Create contact ────────────────────────────────────────────────────────────
router.post("/accounts/:accountId/contacts", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const body = req.body;
  if (!body.name?.trim()) { res.status(400).json({ error: "name is required" }); return; }

  // Dedup: check for existing contact by email or phone
  if (body.email || body.phone) {
    const conditions = [];
    if (body.email) conditions.push(eq(contactsTable.email, body.email.trim()));
    if (body.phone) conditions.push(eq(contactsTable.phone, body.phone.trim()));
    const existing = await db.select({ id: contactsTable.id }).from(contactsTable)
      .where(and(eq(contactsTable.accountId, accountId), or(...conditions)));
    if (existing.length > 0) {
      res.status(409).json({ error: "Contact with this email or phone already exists", existingId: existing[0].id });
      return;
    }
  }

  const allowedFields = [
    "name","firstName","lastName","email","phone","businessName","website",
    "address","city","state","country","postalCode","timezone","dateOfBirth",
    "score","source","membershipStatus","notes","tags","customFieldValues"
  ];
  const values: Record<string, unknown> = { accountId };
  for (const k of allowedFields) {
    if (k in body) {
      const v = body[k];
      if (["email","phone","address","website"].includes(k) && typeof v === "string") {
        values[k] = v.trim() || null;
      } else {
        values[k] = v;
      }
    }
  }

  const [contact] = await db.insert(contactsTable).values(values as any).returning();
  fireTrigger(accountId, "trigger_contact_created", contact.id).catch(() => {});
  res.status(201).json(contact);
});

// ── Update contact ────────────────────────────────────────────────────────────
router.patch("/accounts/:accountId/contacts/:contactId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const contactId = parseInt(req.params.contactId);
  if (isNaN(accountId) || isNaN(contactId)) { res.status(400).json({ error: "Invalid params" }); return; }

  const allowedFields = [
    "name","firstName","lastName","email","phone","businessName","website",
    "address","city","state","country","postalCode","timezone","dateOfBirth",
    "score","source","membershipStatus","notes","tags","customFieldValues"
  ];

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  for (const key of allowedFields) {
    if (key in req.body) {
      const v = req.body[key];
      if (["email","phone","address","website"].includes(key) && typeof v === "string") {
        updates[key] = v.trim() || null;
      } else {
        updates[key] = v;
      }
    }
  }
  if (Object.keys(updates).length <= 1) { res.status(400).json({ error: "No updatable fields provided" }); return; }

  const [before] = await db.select().from(contactsTable).where(eq(contactsTable.id, contactId));
  if (!before) { res.status(404).json({ error: "Contact not found" }); return; }

  const [updated] = await db.update(contactsTable).set(updates as any).where(eq(contactsTable.id, contactId)).returning();

  if (updates.tags && Array.isArray(updates.tags)) {
    const prevTags = new Set(before.tags ?? []);
    const addedTags = (updates.tags as string[]).filter(t => !prevTags.has(t));
    for (const tag of addedTags) {
      fireTrigger(accountId, "trigger_tag_added", contactId, { tag }).catch(() => {});
    }
  }
  if (updates.score && updates.score !== before.score) {
    fireTrigger(accountId, "trigger_lead_score_changed", contactId, { score: updates.score as string }).catch(() => {});
  }

  res.json(updated);
});

// ── Delete contact ────────────────────────────────────────────────────────────
router.delete("/accounts/:accountId/contacts/:contactId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const contactId = parseInt(req.params.contactId);
  if (isNaN(accountId) || isNaN(contactId)) { res.status(400).json({ error: "Invalid params" }); return; }

  await db.delete(contactsTable).where(and(eq(contactsTable.id, contactId), eq(contactsTable.accountId, accountId)));
  res.status(204).send();
});

// ── Bulk actions ──────────────────────────────────────────────────────────────
router.post("/accounts/:accountId/contacts/bulk", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const { action, contactIds, payload } = req.body as {
    action: string;
    contactIds: number[];
    payload?: Record<string, unknown>;
  };

  if (!Array.isArray(contactIds) || contactIds.length === 0) {
    res.status(400).json({ error: "contactIds must be a non-empty array" });
    return;
  }

  const ids = contactIds.map(Number).filter(n => !isNaN(n));

  switch (action) {
    case "add_tags": {
      const newTags = (payload?.tags as string[]) ?? [];
      const existing = await db.select().from(contactsTable)
        .where(and(eq(contactsTable.accountId, accountId), inArray(contactsTable.id, ids)));
      for (const c of existing) {
        const merged = Array.from(new Set([...(c.tags ?? []), ...newTags]));
        await db.update(contactsTable).set({ tags: merged, updatedAt: new Date() }).where(eq(contactsTable.id, c.id));
        for (const tag of newTags) {
          if (!c.tags?.includes(tag)) {
            fireTrigger(accountId, "trigger_tag_added", c.id, { tag }).catch(() => {});
          }
        }
      }
      res.json({ success: true, affected: ids.length });
      break;
    }
    case "remove_tags": {
      const removeTags = new Set((payload?.tags as string[]) ?? []);
      const existing = await db.select().from(contactsTable)
        .where(and(eq(contactsTable.accountId, accountId), inArray(contactsTable.id, ids)));
      for (const c of existing) {
        const filtered = (c.tags ?? []).filter(t => !removeTags.has(t));
        await db.update(contactsTable).set({ tags: filtered, updatedAt: new Date() }).where(eq(contactsTable.id, c.id));
      }
      res.json({ success: true, affected: ids.length });
      break;
    }
    case "update_score": {
      const score = payload?.score as string;
      await db.update(contactsTable).set({ score, updatedAt: new Date() })
        .where(and(eq(contactsTable.accountId, accountId), inArray(contactsTable.id, ids)));
      res.json({ success: true, affected: ids.length });
      break;
    }
    case "delete": {
      await db.delete(contactsTable)
        .where(and(eq(contactsTable.accountId, accountId), inArray(contactsTable.id, ids)));
      res.json({ success: true, affected: ids.length });
      break;
    }
    default:
      res.status(400).json({ error: `Unknown bulk action: ${action}` });
  }
});

// ── Smart Lists ───────────────────────────────────────────────────────────────
router.get("/accounts/:accountId/smart-lists", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const lists = await db.select().from(smartListsTable).where(eq(smartListsTable.accountId, accountId));
  res.json(lists);
});

router.post("/accounts/:accountId/smart-lists", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { name, filters } = req.body;
  if (!name?.trim()) { res.status(400).json({ error: "name is required" }); return; }
  const [list] = await db.insert(smartListsTable).values({ accountId, name: name.trim(), filters: filters ?? [] }).returning();
  res.status(201).json(list);
});

router.delete("/accounts/:accountId/smart-lists/:listId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const listId = parseInt(req.params.listId);
  if (isNaN(accountId) || isNaN(listId)) { res.status(400).json({ error: "Invalid params" }); return; }
  await db.delete(smartListsTable).where(and(eq(smartListsTable.id, listId), eq(smartListsTable.accountId, accountId)));
  res.status(204).send();
});

export default router;
