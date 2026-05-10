import { Router, type IRouter } from "express";
import { db, smartListsTable, contactsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";

const router: IRouter = Router();

// ─── Filter Engine ────────────────────────────────────────────────────────────

type FilterRule = {
  field: string;
  operator: string;
  value: string;
};

function applyFilters(contacts: any[], filters: FilterRule[]): any[] {
  if (!filters || !filters.length) return contacts;
  return contacts.filter(contact => {
    return filters.every(rule => {
      const raw = contact[rule.field];
      const val = rule.value ?? "";

      if (rule.field === "tags") {
        const tags: string[] = Array.isArray(raw) ? raw : [];
        if (rule.operator === "has_tag")      return tags.includes(val);
        if (rule.operator === "not_has_tag")  return !tags.includes(val);
        if (rule.operator === "is_empty")     return tags.length === 0;
        if (rule.operator === "not_empty")    return tags.length > 0;
        return true;
      }

      if (rule.field === "createdAt" || rule.field === "lastContact") {
        const d = raw ? new Date(raw).getTime() : 0;
        const v = val ? new Date(val).getTime() : 0;
        if (rule.operator === "greater_than") return d > v;
        if (rule.operator === "less_than")    return d < v;
        if (rule.operator === "equals")       return new Date(raw).toDateString() === new Date(val).toDateString();
        return true;
      }

      const strRaw = raw == null ? "" : String(raw).toLowerCase();
      const strVal = val.toLowerCase();
      switch (rule.operator) {
        case "equals":       return strRaw === strVal;
        case "not_equals":   return strRaw !== strVal;
        case "contains":     return strRaw.includes(strVal);
        case "not_contains": return !strRaw.includes(strVal);
        case "is_empty":     return strRaw === "";
        case "not_empty":    return strRaw !== "";
        case "greater_than": return parseFloat(strRaw) > parseFloat(strVal);
        case "less_than":    return parseFloat(strRaw) < parseFloat(strVal);
        default:             return true;
      }
    });
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// SMART LISTS CRUD
// ─────────────────────────────────────────────────────────────────────────────

router.get("/accounts/:accountId/smart-lists", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const rows = await db.select().from(smartListsTable)
    .where(eq(smartListsTable.accountId, accountId))
    .orderBy(desc(smartListsTable.createdAt));
  res.json(rows);
});

router.get("/accounts/:accountId/smart-lists/:listId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const listId = parseInt(req.params.listId);
  if (isNaN(accountId) || isNaN(listId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [list] = await db.select().from(smartListsTable)
    .where(and(eq(smartListsTable.id, listId), eq(smartListsTable.accountId, accountId)));
  if (!list) { res.status(404).json({ error: "Smart list not found" }); return; }

  const allContacts = await db.select().from(contactsTable).where(eq(contactsTable.accountId, accountId));
  const filters = Array.isArray(list.filters) ? list.filters as FilterRule[] : [];
  const contacts = applyFilters(allContacts, filters);
  res.json({ ...list, contacts, contactCount: contacts.length });
});

router.post("/accounts/:accountId/smart-lists", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { name, filters = [] } = req.body;
  if (!name?.trim()) { res.status(400).json({ error: "name is required" }); return; }

  const [row] = await db.insert(smartListsTable).values({
    accountId, name: name.trim(), filters,
  }).returning();

  const allContacts = await db.select().from(contactsTable).where(eq(contactsTable.accountId, accountId));
  const contactCount = applyFilters(allContacts, filters as FilterRule[]).length;
  res.status(201).json({ ...row, contactCount });
});

router.patch("/accounts/:accountId/smart-lists/:listId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const listId = parseInt(req.params.listId);
  if (isNaN(accountId) || isNaN(listId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const updates: Record<string, any> = {};
  if (req.body.name !== undefined) updates.name = String(req.body.name).trim();
  if (req.body.filters !== undefined) updates.filters = req.body.filters;

  const [row] = await db.update(smartListsTable).set(updates)
    .where(and(eq(smartListsTable.id, listId), eq(smartListsTable.accountId, accountId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Smart list not found" }); return; }
  res.json(row);
});

router.delete("/accounts/:accountId/smart-lists/:listId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const listId = parseInt(req.params.listId);
  await db.delete(smartListsTable)
    .where(and(eq(smartListsTable.id, listId), eq(smartListsTable.accountId, accountId)));
  res.status(204).end();
});

router.post("/accounts/:accountId/smart-lists/preview", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { filters = [] } = req.body;

  const allContacts = await db.select().from(contactsTable).where(eq(contactsTable.accountId, accountId));
  const matched = applyFilters(allContacts, filters as FilterRule[]);
  res.json({ contactCount: matched.length, contacts: matched.slice(0, 5) });
});

export default router;
