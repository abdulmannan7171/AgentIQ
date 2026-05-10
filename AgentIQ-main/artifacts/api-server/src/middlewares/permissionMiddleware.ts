/**
 * permissionMiddleware — granular permission checks.
 *
 * Usage:
 *   router.post("/accounts/:accountId/contacts",
 *     requireAccountAccess,
 *     requirePermission("contacts:write", "account"),
 *     async (req, res) => { ... });
 *
 * "account" scope: reads accountId from req.params.accountId
 * "agency"  scope: reads agencyId  from req.params.agencyId
 */

import type { Request, Response, NextFunction } from "express";
import { hasPermission } from "../lib/auth/rbac.js";
import type { Permission } from "../lib/auth/permissions.js";

type PermissionScope = "account" | "agency" | "global";

export function requirePermission(permission: Permission, scope: PermissionScope = "global") {
  return (req: Request, res: Response, next: NextFunction): void => {
    // AUTH_BYPASS: skip when no user
    if (!req.user && process.env["AUTH_BYPASS"] === "true") {
      next();
      return;
    }
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    // Superadmin bypasses all permission checks
    if (req.user.systemRole === "superadmin") {
      next();
      return;
    }

    const userId = req.user.id;
    let ctx: { accountId?: number; agencyId?: number } = {};

    if (scope === "account") {
      const accountId = parseInt(String(req.params["accountId"] ?? ""), 10);
      if (isNaN(accountId)) {
        res.status(400).json({ error: "Invalid accountId" });
        return;
      }
      ctx = { accountId };
    } else if (scope === "agency") {
      const agencyId = parseInt(String(req.params["agencyId"] ?? ""), 10);
      if (isNaN(agencyId)) {
        res.status(400).json({ error: "Invalid agencyId" });
        return;
      }
      ctx = { agencyId };
    }

    hasPermission(userId, permission, ctx)
      .then((allowed) => {
        if (!allowed) {
          res.status(403).json({ error: `Permission denied: ${permission}` });
          return;
        }
        next();
      })
      .catch((err: unknown) => {
        console.error("[permissionMiddleware] Error:", err);
        res.status(500).json({ error: "Permission check error" });
      });
  };
}
