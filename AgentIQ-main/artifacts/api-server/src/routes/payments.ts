import { Router, type IRouter } from "express";
import { db, accountProductsTable, invoicesTable, subscriptionsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";

const router: IRouter = Router();

// ─── Helpers ──────────────────────────────────────────────────────────────────

function nextInvoiceNumber(existing: string[]): string {
  if (!existing.length) return "INV-0001";
  const nums = existing
    .map(n => parseInt(n.replace(/\D/g, ""), 10))
    .filter(n => !isNaN(n));
  const next = nums.length ? Math.max(...nums) + 1 : 1;
  return `INV-${String(next).padStart(4, "0")}`;
}

function calcInvoiceTotals(lineItems: any[]): { subtotal: number; taxAmount: number; total: number } {
  let subtotal = 0, taxAmount = 0;
  for (const item of lineItems) {
    const itemTotal = (item.qty ?? 1) * (item.unitPrice ?? 0);
    subtotal += itemTotal;
    taxAmount += itemTotal * ((item.taxRate ?? 0) / 100);
  }
  return { subtotal, taxAmount, total: subtotal + taxAmount };
}

// ─────────────────────────────────────────────────────────────────────────────
// PRODUCTS CATALOG
// ─────────────────────────────────────────────────────────────────────────────

router.get("/accounts/:accountId/payments/products", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const rows = await db.select().from(accountProductsTable)
    .where(eq(accountProductsTable.accountId, accountId))
    .orderBy(desc(accountProductsTable.createdAt));
  res.json(rows);
});

router.post("/accounts/:accountId/payments/products", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const {
    name, description = "", type = "one_time", price = 0, currency = "USD",
    billingInterval, stripePriceId, stripeProductId, taxEnabled = false,
    taxRate = 0, isActive = true, imageUrl,
  } = req.body;
  if (!name?.trim()) { res.status(400).json({ error: "name is required" }); return; }

  const [row] = await db.insert(accountProductsTable).values({
    accountId, name: name.trim(), description, type, price: Number(price),
    currency, billingInterval, stripePriceId, stripeProductId,
    taxEnabled: Boolean(taxEnabled), taxRate: Number(taxRate),
    isActive: Boolean(isActive), imageUrl,
  }).returning();
  res.status(201).json(row);
});

router.patch("/accounts/:accountId/payments/products/:productId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const productId = parseInt(req.params.productId);
  if (isNaN(accountId) || isNaN(productId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const allowed = ["name", "description", "type", "price", "currency", "billingInterval",
    "stripePriceId", "stripeProductId", "taxEnabled", "taxRate", "isActive", "imageUrl"];
  const updates: Record<string, any> = { updatedAt: new Date() };
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  const [row] = await db.update(accountProductsTable).set(updates)
    .where(and(eq(accountProductsTable.id, productId), eq(accountProductsTable.accountId, accountId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Product not found" }); return; }
  res.json(row);
});

router.delete("/accounts/:accountId/payments/products/:productId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const productId = parseInt(req.params.productId);
  await db.delete(accountProductsTable)
    .where(and(eq(accountProductsTable.id, productId), eq(accountProductsTable.accountId, accountId)));
  res.status(204).end();
});

// ─────────────────────────────────────────────────────────────────────────────
// INVOICES
// ─────────────────────────────────────────────────────────────────────────────

router.get("/accounts/:accountId/payments/invoices", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { status, contactId } = req.query as Record<string, string>;

  let rows = await db.select().from(invoicesTable)
    .where(eq(invoicesTable.accountId, accountId))
    .orderBy(desc(invoicesTable.createdAt));

  if (status && status !== "all") rows = rows.filter(r => r.status === status);
  if (contactId) rows = rows.filter(r => r.contactId === parseInt(contactId));

  const now = new Date();
  const updated = await Promise.all(rows.map(async (inv) => {
    if (inv.status === "sent" && inv.dueDate && new Date(inv.dueDate) < now) {
      const [u] = await db.update(invoicesTable)
        .set({ status: "overdue", updatedAt: now })
        .where(eq(invoicesTable.id, inv.id)).returning();
      return u ?? inv;
    }
    return inv;
  }));
  res.json(updated);
});

router.get("/accounts/:accountId/payments/invoices/:invoiceId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const invoiceId = parseInt(req.params.invoiceId);
  const [row] = await db.select().from(invoicesTable)
    .where(and(eq(invoicesTable.id, invoiceId), eq(invoicesTable.accountId, accountId)));
  if (!row) { res.status(404).json({ error: "Invoice not found" }); return; }
  res.json(row);
});

router.post("/accounts/:accountId/payments/invoices", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const existing = await db.select({ n: invoicesTable.invoiceNumber })
    .from(invoicesTable).where(eq(invoicesTable.accountId, accountId));
  const invoiceNumber = nextInvoiceNumber(existing.map(r => r.n));

  const {
    contactId, contactName, contactEmail, lineItems = [], dueDate, notes, currency = "USD",
  } = req.body;
  if (!contactName?.trim()) { res.status(400).json({ error: "contactName is required" }); return; }

  const totals = calcInvoiceTotals(lineItems);
  const [row] = await db.insert(invoicesTable).values({
    accountId, invoiceNumber, contactId: contactId ? Number(contactId) : undefined,
    contactName: contactName.trim(), contactEmail,
    lineItems, ...totals, currency, dueDate, notes, status: "draft",
  }).returning();
  res.status(201).json(row);
});

router.patch("/accounts/:accountId/payments/invoices/:invoiceId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const invoiceId = parseInt(req.params.invoiceId);
  if (isNaN(accountId) || isNaN(invoiceId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const updates: Record<string, any> = { updatedAt: new Date() };
  const editable = ["contactId", "contactName", "contactEmail", "lineItems", "dueDate", "notes", "currency"];
  for (const key of editable) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  if (req.body.lineItems) {
    const t = calcInvoiceTotals(req.body.lineItems);
    updates.subtotal = t.subtotal; updates.taxAmount = t.taxAmount; updates.total = t.total;
  }
  if (req.body.status) {
    updates.status = req.body.status;
    if (req.body.status === "sent") updates.sentAt = new Date();
    if (req.body.status === "paid") updates.paidAt = new Date();
  }

  const [row] = await db.update(invoicesTable).set(updates)
    .where(and(eq(invoicesTable.id, invoiceId), eq(invoicesTable.accountId, accountId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Invoice not found" }); return; }
  res.json(row);
});

router.post("/accounts/:accountId/payments/invoices/:invoiceId/send", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const invoiceId = parseInt(req.params.invoiceId);
  const [row] = await db.update(invoicesTable)
    .set({ status: "sent", sentAt: new Date(), updatedAt: new Date() })
    .where(and(eq(invoicesTable.id, invoiceId), eq(invoicesTable.accountId, accountId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Invoice not found" }); return; }
  res.json({ success: true, invoice: row });
});

router.post("/accounts/:accountId/payments/invoices/:invoiceId/mark-paid", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const invoiceId = parseInt(req.params.invoiceId);
  const [row] = await db.update(invoicesTable)
    .set({ status: "paid", paidAt: new Date(), updatedAt: new Date() })
    .where(and(eq(invoicesTable.id, invoiceId), eq(invoicesTable.accountId, accountId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Invoice not found" }); return; }
  res.json(row);
});

router.delete("/accounts/:accountId/payments/invoices/:invoiceId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const invoiceId = parseInt(req.params.invoiceId);
  await db.delete(invoicesTable)
    .where(and(eq(invoicesTable.id, invoiceId), eq(invoicesTable.accountId, accountId)));
  res.status(204).end();
});

// ─────────────────────────────────────────────────────────────────────────────
// SUBSCRIPTIONS
// ─────────────────────────────────────────────────────────────────────────────

router.get("/accounts/:accountId/payments/subscriptions", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { status } = req.query as Record<string, string>;

  let rows = await db.select().from(subscriptionsTable)
    .where(eq(subscriptionsTable.accountId, accountId))
    .orderBy(desc(subscriptionsTable.createdAt));
  if (status && status !== "all") rows = rows.filter(r => r.status === status);
  res.json(rows);
});

router.post("/accounts/:accountId/payments/subscriptions", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const {
    contactId, contactName, contactEmail, productId, productName,
    amount, currency = "USD", interval = "monthly",
    stripeSubscriptionId, stripeCustomerId, currentPeriodStart, currentPeriodEnd,
  } = req.body;
  if (!contactName?.trim() || !productName?.trim()) {
    res.status(400).json({ error: "contactName and productName are required" }); return;
  }
  const [row] = await db.insert(subscriptionsTable).values({
    accountId, contactId: contactId ? Number(contactId) : undefined,
    contactName: contactName.trim(), contactEmail,
    productId: productId ? Number(productId) : undefined, productName,
    amount: Number(amount ?? 0), currency, interval,
    stripeSubscriptionId, stripeCustomerId,
    currentPeriodStart: currentPeriodStart ? new Date(currentPeriodStart) : undefined,
    currentPeriodEnd: currentPeriodEnd ? new Date(currentPeriodEnd) : undefined,
    status: "active",
  }).returning();
  res.status(201).json(row);
});

router.patch("/accounts/:accountId/payments/subscriptions/:subId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const subId = parseInt(req.params.subId);
  if (isNaN(accountId) || isNaN(subId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const updates: Record<string, any> = { updatedAt: new Date() };
  if (req.body.status) {
    updates.status = req.body.status;
    if (req.body.status === "cancelled") updates.cancelledAt = new Date();
    if (req.body.status === "paused") updates.pausedAt = new Date();
    if (req.body.status === "active") { updates.cancelledAt = null; updates.pausedAt = null; }
  }
  const [row] = await db.update(subscriptionsTable).set(updates)
    .where(and(eq(subscriptionsTable.id, subId), eq(subscriptionsTable.accountId, accountId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Subscription not found" }); return; }
  res.json(row);
});

// ─── Stats ─────────────────────────────────────────────────────────────────

router.get("/accounts/:accountId/payments/stats", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const invoices = await db.select().from(invoicesTable).where(eq(invoicesTable.accountId, accountId));
  const subscriptions = await db.select().from(subscriptionsTable).where(eq(subscriptionsTable.accountId, accountId));

  const totalRevenue = invoices.filter(i => i.status === "paid").reduce((s, i) => s + (i.total ?? 0), 0);
  const outstandingRevenue = invoices.filter(i => ["sent", "overdue"].includes(i.status)).reduce((s, i) => s + (i.total ?? 0), 0);
  const mrr = subscriptions.filter(s => s.status === "active" && s.interval === "monthly").reduce((s, sub) => s + (sub.amount ?? 0), 0);
  const activeSubscriptions = subscriptions.filter(s => s.status === "active").length;

  res.json({
    totalRevenue, outstandingRevenue, mrr, activeSubscriptions,
    invoiceCount: invoices.length,
    paidInvoices: invoices.filter(i => i.status === "paid").length,
    overdueInvoices: invoices.filter(i => i.status === "overdue").length,
  });
});

export default router;
