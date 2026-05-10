/**
 * tenancyMiddleware — enforces multi-tenant isolation.
 *
 * Call these after authMiddleware on routes that have :accountId or
 * :agencyId in their path params.
 *
 *   router.get("/accounts/:accountId/contacts",
 *     requireAccountAccess,
 *     async (req, res) => { ... });
 *
 * If AUTH_BYPASS=true and req.user is null, the checks are skipped
 * (dev convenience only — never in production).
 */

import type { Request, Response, NextFunction } from "express";
import { canAccessAccount, canAccessAgency } from "../lib/auth/rbac.js";

export function requireAccountAccess(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  // AUTH_BYPASS: skip tenancy when no user attached
  if (!req.user && process.env["AUTH_BYPASS"] === "true") {
    next();
    return;
  }
  if (!req.user) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  const accountId = parseInt(String(req.params["accountId"] ?? ""), 10);
  if (isNaN(accountId)) {
    res.status(400).json({ error: "Invalid accountId" });
    return;
  }

  canAccessAccount(req.user.id, accountId)
    .then((allowed) => {
      if (!allowed) {
        res.status(403).json({ error: "Access denied to this account" });
        return;
      }
      next();
    })
    .catch((err: unknown) => {
      console.error("[tenancyMiddleware] DB error:", err);
      res.status(500).json({ error: "Authorization error" });
    });
}

export function requireAgencyAccess(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user && process.env["AUTH_BYPASS"] === "true") {
    next();
    return;
  }
  if (!req.user) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  const agencyId = parseInt(String(req.params["agencyId"] ?? ""), 10);
  if (isNaN(agencyId)) {
    res.status(400).json({ error: "Invalid agencyId" });
    return;
  }

  canAccessAgency(req.user.id, agencyId)
    .then((allowed) => {
      if (!allowed) {
        res.status(403).json({ error: "Access denied to this agency" });
        return;
      }
      next();
    })
    .catch((err: unknown) => {
      console.error("[tenancyMiddleware] DB error:", err);
      res.status(500).json({ error: "Authorization error" });
    });
}
