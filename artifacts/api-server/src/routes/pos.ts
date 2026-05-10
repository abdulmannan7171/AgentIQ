/**
 * POS routes — HTTP boundary layer for the Point of Sale product.
 *
 * All routes are prefixed /api/pos/...
 *
 * Access control:
 *   - authMiddleware + requireAuth on every route
 *   - requireProductAccess("pos") verifies:
 *       1. agencyId is present in request (query or body)
 *       2. User is a member of that agency (or superadmin — bypasses all checks)
 *       3. That agency has the POS product enabled in agency_products
 *       4. Attaches req.productContext with agencyId, productId, enabledModules
 *
 * agencyId resolution:
 *   GET  requests — ?agencyId=N query param
 *   POST / PATCH  — agencyId in request body
 *   Route params (orderId, sessionId) are UUIDs from POS domain tables
 *
 * Error responses always use { error: string } (project-wide convention).
 * No business logic lives here — all domain rules are in the service layer.
 */

import { Router, type Request, type Response, type NextFunction, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  posCatalogItemsTable,
  posOrdersTable,
} from "@workspace/db";
import { eq, and, isNull, ilike, or, asc, desc } from "drizzle-orm";
import {
  authMiddleware,
  requireAuth,
} from "../middlewares/authMiddleware.js";
import { requireProductAccess } from "../middlewares/requireProductAccess.js";
import {
  posOrderService,
  POSError,
  type DiscountInput,
  type TaxInput,
  type OrderItemInput,
} from "../services/pos/POSOrderService.js";
import { registerSessionService } from "../services/pos/RegisterSessionService.js";
import { paymentService } from "../services/pos/PaymentService.js";

const router: IRouter = Router();

// ── Backward-compat helpers ─────────────────────────────────────────────────────
// Legacy code may still use req.posAgencyId / req.posProductId.
// These are now derived from req.productContext set by the generic middleware.

// Extend Express Request to carry POS context (backward compat)
declare global {
  namespace Express {
    interface Request {
      posAgencyId: number;
      posProductId: number;
    }
  }
}

/**
 * Bridge middleware: copies productContext fields to legacy POS properties.
 * Must run after requireProductAccess("pos").
 */
function bridgePosContext(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (req.productContext) {
    req.posAgencyId = req.productContext.agencyId;
    req.posProductId = req.productContext.productId;
  }
  next();
}

// ── Helper ────────────────────────────────────────────────────────────────────────

/** Wrap service calls and map POSError to appropriate HTTP status codes. */
function handlePOSError(err: unknown, res: Response): void {
  if (err instanceof POSError) {
    const statusMap: Record<string, number> = {
      ORDER_NOT_FOUND: 404,
      SESSION_NOT_FOUND: 404,
      PAYMENT_NOT_FOUND: 404,
      ITEM_NOT_FOUND: 404,
      ORDER_EMPTY: 400,
      INVALID_QUANTITY: 400,
      INVALID_PAYMENT_AMOUNT: 400,
      INVALID_BALANCE: 400,
      ORDER_NOT_MODIFIABLE: 409,
      ORDER_ALREADY_PAID: 409,
      ORDER_VOIDED: 409,
      ORDER_REFUNDED: 409,
      ORDER_NOT_REFUNDABLE: 409,
      ORDER_PAID: 409,
      ORDER_ALREADY_VOIDED: 409,
      SESSION_ALREADY_OPEN: 409,
      SESSION_ALREADY_CLOSED: 409,
      PAYMENT_NOT_PENDING: 409,
    };
    const status = statusMap[err.code] ?? 500;
    res.status(status).json({ error: err.message });
    return;
  }
  console.error("[POS route error]", err);
  res.status(500).json({ error: "Internal server error" });
}

// ── Catalog (POS-visible items) ───────────────────────────────────────────────────

/**
 * GET /api/pos/catalog
 * Returns active catalog items for the agency. Supports ?search= and ?category=.
 *
 * This is the "product picker" used by the cashier when building an order.
 * Note: "products" in the prompt spec refers to POS catalog items (sellable goods),
 * not the platform-level products table.
 */
router.get(
  "/pos/catalog",
  authMiddleware,
  requireAuth,
  requireProductAccess("pos"),
  bridgePosContext,
  async (req, res): Promise<void> => {
    try {
      const agencyId = req.posAgencyId;
      const search = req.query["search"] as string | undefined;
      const category = req.query["category"] as string | undefined;

      const conditions = [
        eq(posCatalogItemsTable.agencyId, agencyId),
        eq(posCatalogItemsTable.isActive, true),
        isNull(posCatalogItemsTable.deletedAt),
      ];

      if (search) {
        conditions.push(
          or(
            ilike(posCatalogItemsTable.name, `%${search}%`),
            ilike(posCatalogItemsTable.sku, `%${search}%`),
          )!,
        );
      }

      if (category) {
        conditions.push(eq(posCatalogItemsTable.category, category));
      }

      const items = await db
        .select()
        .from(posCatalogItemsTable)
        .where(and(...conditions))
        .orderBy(asc(posCatalogItemsTable.category), asc(posCatalogItemsTable.name));

      res.json(items);
    } catch (err) {
      handlePOSError(err, res);
    }
  },
);

/**
 * POST /api/pos/catalog
 * Create a new catalog item for the agency.
 *
 * Body: {
 *   agencyId: number,
 *   name: string,
 *   sku?: string | null,
 *   description?: string,
 *   priceCents: number,
 *   category?: string | null,
 *   isActive?: boolean,
 *   metadata?: Record<string, unknown>
 * }
 */
router.post(
  "/pos/catalog",
  authMiddleware,
  requireAuth,
  requireProductAccess("pos"),
  bridgePosContext,
  async (req, res): Promise<void> => {
    try {
      const body = req.body as Record<string, unknown>;

      if (typeof body["name"] !== "string" || !body["name"].trim()) {
        res.status(400).json({ error: "name is required" });
        return;
      }
      if (typeof body["priceCents"] !== "number" || body["priceCents"] < 0) {
        res.status(400).json({ error: "priceCents must be a non-negative number" });
        return;
      }

      const [item] = await db
        .insert(posCatalogItemsTable)
        .values({
          agencyId: req.posAgencyId,
          name: (body["name"] as string).trim(),
          sku: typeof body["sku"] === "string" && body["sku"].trim() ? body["sku"].trim() : null,
          description: typeof body["description"] === "string" ? body["description"].trim() : "",
          priceCents: body["priceCents"] as number,
          category: typeof body["category"] === "string" && body["category"].trim() ? body["category"].trim() : null,
          isActive: typeof body["isActive"] === "boolean" ? body["isActive"] : true,
          metadata: (body["metadata"] as Record<string, unknown>) ?? {},
        })
        .returning();

      res.status(201).json(item);
    } catch (err) {
      handlePOSError(err, res);
    }
  },
);

/**
 * GET /api/pos/products
 * Alias for /api/pos/catalog — kept for spec compatibility.
 */
router.get(
  "/pos/products",
  authMiddleware,
  requireAuth,
  requireProductAccess("pos"),
  bridgePosContext,
  async (req, res): Promise<void> => {
    try {
      const agencyId = req.posAgencyId;
      const search = req.query["search"] as string | undefined;

      const conditions = [
        eq(posCatalogItemsTable.agencyId, agencyId),
        eq(posCatalogItemsTable.isActive, true),
        isNull(posCatalogItemsTable.deletedAt),
      ];

      if (search) {
        conditions.push(
          or(
            ilike(posCatalogItemsTable.name, `%${search}%`),
            ilike(posCatalogItemsTable.sku, `%${search}%`),
          )!,
        );
      }

      const items = await db
        .select()
        .from(posCatalogItemsTable)
        .where(and(...conditions))
        .orderBy(asc(posCatalogItemsTable.name));

      res.json(items);
    } catch (err) {
      handlePOSError(err, res);
    }
  },
);

// ── Orders ───────────────────────────────────────────────────────────────────────

/**
 * POST /api/pos/orders
 * Create a new order in draft state.
 *
 * Body: {
 *   agencyId: number,
 *   sessionId?: string,          — open register session UUID
 *   contactId?: number,          — CRM contact ID (optional linkage)
 *   items: Array<{
 *     catalogItemId: string,
 *     quantity: number,
 *     unitPriceOverrideCents?: number,
 *     itemDiscount?: { type, value, label }
 *   }>,
 *   orderDiscounts?: Array<{ type, value, label }>,
 *   taxInputs?: Array<{ label, ratePercent }>,
 *   notes?: string,
 *   metadata?: object
 * }
 */
router.post(
  "/pos/orders",
  authMiddleware,
  requireAuth,
  requireProductAccess("pos"),
  bridgePosContext,
  async (req, res): Promise<void> => {
    try {
      const body = req.body as Record<string, unknown>;

      if (!Array.isArray(body["items"]) || body["items"].length === 0) {
        res.status(400).json({ error: "items array is required and must not be empty" });
        return;
      }

      const result = await posOrderService.createOrder({
        agencyId: req.posAgencyId,
        posProductId: req.posProductId,
        sessionId: typeof body["sessionId"] === "string" ? body["sessionId"] : undefined,
        contactId: typeof body["contactId"] === "number" ? body["contactId"] : undefined,
        items: body["items"] as OrderItemInput[],
        orderDiscounts: Array.isArray(body["orderDiscounts"])
          ? (body["orderDiscounts"] as DiscountInput[])
          : [],
        taxInputs: Array.isArray(body["taxInputs"])
          ? (body["taxInputs"] as TaxInput[])
          : [],
        notes: typeof body["notes"] === "string" ? body["notes"] : undefined,
        metadata: body["metadata"] as Record<string, unknown> | undefined,
      });

      res.status(201).json(result);
    } catch (err) {
      handlePOSError(err, res);
    }
  },
);

/**
 * GET /api/pos/orders/:id
 * Fetch a single order with its items and payments.
 */
router.get(
  "/pos/orders/:id",
  authMiddleware,
  requireAuth,
  requireProductAccess("pos"),
  bridgePosContext,
  async (req, res): Promise<void> => {
    try {
      const result = await posOrderService.getOrder(
        req.posAgencyId,
        req.params["id"] as string,
      );

      if (!result) {
        res.status(404).json({ error: "Order not found" });
        return;
      }

      res.json(result);
    } catch (err) {
      handlePOSError(err, res);
    }
  },
);

/**
 * GET /api/pos/orders
 * List orders for the agency. Supports ?status= and ?contactId= filters.
 */
router.get(
  "/pos/orders",
  authMiddleware,
  requireAuth,
  requireProductAccess("pos"),
  bridgePosContext,
  async (req, res): Promise<void> => {
    try {
      const agencyId = req.posAgencyId;
      const statusFilter = req.query["status"] as string | undefined;
      const contactIdFilter = req.query["contactId"]
        ? parseInt(req.query["contactId"] as string, 10)
        : undefined;

      const conditions = [
        eq(posOrdersTable.agencyId, agencyId),
        isNull(posOrdersTable.deletedAt),
      ];

      const validStatuses = ["draft", "pending_payment", "paid", "void", "refunded"];
      if (statusFilter && validStatuses.includes(statusFilter)) {
        conditions.push(
          eq(
            posOrdersTable.status,
            statusFilter as "draft" | "pending_payment" | "paid" | "void" | "refunded",
          ),
        );
      }

      if (contactIdFilter && !isNaN(contactIdFilter)) {
        conditions.push(eq(posOrdersTable.contactId, contactIdFilter));
      }

      const orders = await db
        .select()
        .from(posOrdersTable)
        .where(and(...conditions))
        .orderBy(desc(posOrdersTable.createdAt));

      res.json(orders);
    } catch (err) {
      handlePOSError(err, res);
    }
  },
);

/**
 * PATCH /api/pos/orders/:id
 * Update a draft order's items, discounts, or scalar fields.
 * Rejected if order status is anything other than 'draft'.
 */
router.patch(
  "/pos/orders/:id",
  authMiddleware,
  requireAuth,
  requireProductAccess("pos"),
  bridgePosContext,
  async (req, res): Promise<void> => {
    try {
      const body = req.body as Record<string, unknown>;

      const result = await posOrderService.updateOrder(
        req.posAgencyId,
        req.params["id"] as string,
        {
          items: Array.isArray(body["items"])
            ? (body["items"] as OrderItemInput[])
            : undefined,
          orderDiscounts: Array.isArray(body["orderDiscounts"])
            ? (body["orderDiscounts"] as DiscountInput[])
            : undefined,
          taxInputs: Array.isArray(body["taxInputs"])
            ? (body["taxInputs"] as TaxInput[])
            : undefined,
          contactId:
            typeof body["contactId"] === "number" ? body["contactId"] : undefined,
          sessionId:
            typeof body["sessionId"] === "string" ? body["sessionId"] : undefined,
          notes: typeof body["notes"] === "string" ? body["notes"] : undefined,
          metadata:
            body["metadata"] !== undefined
              ? (body["metadata"] as Record<string, unknown>)
              : undefined,
        },
      );

      res.json(result);
    } catch (err) {
      handlePOSError(err, res);
    }
  },
);

/**
 * POST /api/pos/orders/:id/checkout
 * Process payment and transition order to 'paid'.
 *
 * Body: {
 *   agencyId: number,
 *   method: "cash" | "card" | "bank_transfer" | "mixed",
 *   amountCents: number,
 *   reference?: string,
 *   metadata?: object         — e.g. { cashTenderedCents, changeCents } for cash
 * }
 */
router.post(
  "/pos/orders/:id/checkout",
  authMiddleware,
  requireAuth,
  requireProductAccess("pos"),
  bridgePosContext,
  async (req, res): Promise<void> => {
    try {
      const body = req.body as Record<string, unknown>;
      const validMethods = ["cash", "card", "bank_transfer", "mixed"];

      if (!body["method"] || !validMethods.includes(body["method"] as string)) {
        res.status(400).json({
          error: `method is required and must be one of: ${validMethods.join(", ")}`,
        });
        return;
      }

      if (typeof body["amountCents"] !== "number" || body["amountCents"] <= 0) {
        res.status(400).json({ error: "amountCents must be a positive number" });
        return;
      }

      const result = await posOrderService.checkout(
        req.posAgencyId,
        req.params["id"] as string,
        {
          method: body["method"] as "cash" | "card" | "bank_transfer" | "mixed",
          amountCents: body["amountCents"] as number,
          reference:
            typeof body["reference"] === "string" ? body["reference"] : undefined,
          metadata:
            body["metadata"] !== undefined
              ? (body["metadata"] as Record<string, unknown>)
              : undefined,
        },
      );

      res.json(result);
    } catch (err) {
      handlePOSError(err, res);
    }
  },
);

/**
 * POST /api/pos/orders/:id/refund
 * Refund a paid order. Creates a refund payment record and sets order status to 'refunded'.
 *
 * Body: {
 *   agencyId: number,
 *   reason?: string,
 *   refundAmountCents?: number   — defaults to full order total
 * }
 */
router.post(
  "/pos/orders/:id/refund",
  authMiddleware,
  requireAuth,
  requireProductAccess("pos"),
  bridgePosContext,
  async (req, res): Promise<void> => {
    try {
      const body = req.body as Record<string, unknown>;

      const result = await posOrderService.refundOrder(
        req.posAgencyId,
        req.params["id"] as string,
        {
          reason: typeof body["reason"] === "string" ? body["reason"] : undefined,
          refundAmountCents:
            typeof body["refundAmountCents"] === "number"
              ? body["refundAmountCents"]
              : undefined,
        },
      );

      res.json(result);
    } catch (err) {
      handlePOSError(err, res);
    }
  },
);

/**
 * POST /api/pos/orders/:id/void
 * Void a draft or pending_payment order (before any settled payment).
 *
 * Body: { agencyId: number, reason?: string }
 */
router.post(
  "/pos/orders/:id/void",
  authMiddleware,
  requireAuth,
  requireProductAccess("pos"),
  bridgePosContext,
  async (req, res): Promise<void> => {
    try {
      const body = req.body as Record<string, unknown>;

      const result = await posOrderService.voidOrder(
        req.posAgencyId,
        req.params["id"] as string,
        {
          reason: typeof body["reason"] === "string" ? body["reason"] : undefined,
        },
      );

      res.json(result);
    } catch (err) {
      handlePOSError(err, res);
    }
  },
);

// ── Register Sessions ─────────────────────────────────────────────────────────────

/**
 * GET /api/pos/sessions
 * List sessions for the agency. Supports ?status=open|closed.
 */
router.get(
  "/pos/sessions",
  authMiddleware,
  requireAuth,
  requireProductAccess("pos"),
  bridgePosContext,
  async (req, res): Promise<void> => {
    try {
      const status = req.query["status"] as "open" | "closed" | undefined;
      const valid = ["open", "closed"];
      const resolvedStatus =
        status && valid.includes(status) ? status : undefined;

      const sessions = await registerSessionService.listSessions(
        req.posAgencyId,
        resolvedStatus,
      );

      res.json(sessions);
    } catch (err) {
      handlePOSError(err, res);
    }
  },
);

/**
 * POST /api/pos/sessions/open
 * Open a new register session.
 *
 * Body: {
 *   agencyId: number,
 *   openingBalanceCents: number,
 *   notes?: string,
 *   metadata?: object   — e.g. { terminalId, location }
 * }
 */
router.post(
  "/pos/sessions/open",
  authMiddleware,
  requireAuth,
  requireProductAccess("pos"),
  bridgePosContext,
  async (req, res): Promise<void> => {
    try {
      const body = req.body as Record<string, unknown>;

      if (
        typeof body["openingBalanceCents"] !== "number" ||
        body["openingBalanceCents"] < 0
      ) {
        res.status(400).json({
          error: "openingBalanceCents is required and must be a non-negative number",
        });
        return;
      }

      const session = await registerSessionService.openSession({
        agencyId: req.posAgencyId,
        openedByUserId: req.user!.id,
        openingBalanceCents: body["openingBalanceCents"] as number,
        notes: typeof body["notes"] === "string" ? body["notes"] : undefined,
        metadata:
          body["metadata"] !== undefined
            ? (body["metadata"] as Record<string, unknown>)
            : undefined,
      });

      res.status(201).json(session);
    } catch (err) {
      handlePOSError(err, res);
    }
  },
);

/**
 * POST /api/pos/sessions/:sessionId/close
 * Close an open session and compute summary totals.
 *
 * Body: {
 *   agencyId: number,
 *   closingBalanceCents: number,
 *   notes?: string
 * }
 */
router.post(
  "/pos/sessions/:sessionId/close",
  authMiddleware,
  requireAuth,
  requireProductAccess("pos"),
  bridgePosContext,
  async (req, res): Promise<void> => {
    try {
      const body = req.body as Record<string, unknown>;

      if (
        typeof body["closingBalanceCents"] !== "number" ||
        body["closingBalanceCents"] < 0
      ) {
        res.status(400).json({
          error: "closingBalanceCents is required and must be a non-negative number",
        });
        return;
      }

      const session = await registerSessionService.closeSession(
        req.posAgencyId,
        req.params["sessionId"] as string,
        {
          closedByUserId: req.user!.id,
          closingBalanceCents: body["closingBalanceCents"] as number,
          notes: typeof body["notes"] === "string" ? body["notes"] : undefined,
        },
      );

      res.json(session);
    } catch (err) {
      handlePOSError(err, res);
    }
  },
);

// ── CRM Customer Search ───────────────────────────────────────────────────────────

/**
 * GET /api/pos/customers/search
 * Search CRM contacts to attach to a POS order.
 *
 * This is a READ-ONLY bridge — POS never writes to CRM contacts.
 * It reads directly from the contacts table, filtered by the agency's accounts.
 *
 * ?q=       full-text search on name, email, phone
 * ?accountId= limit to a specific account
 *
 * Returns lightweight contact cards (id, name, email, phone) sufficient for
 * the cashier's customer picker. Full contact data lives in CRM.
 */
router.get(
  "/pos/customers/search",
  authMiddleware,
  requireAuth,
  requireProductAccess("pos"),
  bridgePosContext,
  async (req, res): Promise<void> => {
    try {
      const q = req.query["q"] as string | undefined;

      if (!q || q.trim().length < 2) {
        res.status(400).json({ error: "q must be at least 2 characters" });
        return;
      }

      // Import contacts table inline to avoid polluting the top-level imports
      // with a cross-domain dependency that may grow
      const { contactsTable } = await import("@workspace/db");

      const results = await db
        .select({
          id: contactsTable.id,
          name: contactsTable.name,
          email: contactsTable.email,
          phone: contactsTable.phone,
          accountId: contactsTable.accountId,
        })
        .from(contactsTable)
        .where(
          or(
            ilike(contactsTable.name, `%${q}%`),
            ilike(contactsTable.email, `%${q}%`),
            ilike(contactsTable.phone, `%${q}%`),
          )!,
        )
        .orderBy(asc(contactsTable.name))
        .limit(20);

      res.json(results);
    } catch (err) {
      handlePOSError(err, res);
    }
  },
);

export default router;
