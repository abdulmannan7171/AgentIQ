/**
 * authMiddleware — JWT verification + user attachment.
 *
 * Reads the Bearer token from Authorization header, verifies it, then
 * fetches the full user record and attaches it to req.user.
 *
 * If AUTH_BYPASS=true (dev only), the header is optional and req.user
 * will be the first superadmin in the DB (or null if none exists).
 * NEVER enable AUTH_BYPASS in production.
 */

import type { Request, Response, NextFunction } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { verifyAccessToken } from "../lib/auth/jwt.js";
import type { User } from "@workspace/db";

// Extend Express Request to carry the authenticated user
declare global {
  namespace Express {
    interface Request {
      user: AuthUser | null;
    }
  }
}

export interface AuthUser {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  systemRole: string;
  status: string;
}

function extractBearer(req: Request): string | null {
  const auth = req.headers["authorization"];
  if (!auth || !auth.startsWith("Bearer ")) return null;
  return auth.slice(7);
}

export function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const bypass = process.env["AUTH_BYPASS"] === "true";

  const token = extractBearer(req);

  if (!token) {
    if (bypass) {
      // In bypass mode attach null and continue — tenancy middleware will skip checks
      req.user = null;
      next();
      return;
    }
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  let payload: ReturnType<typeof verifyAccessToken>;
  try {
    payload = verifyAccessToken(token);
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
    return;
  }

  const userId = parseInt(payload.sub, 10);
  if (isNaN(userId)) {
    res.status(401).json({ error: "Malformed token subject" });
    return;
  }

  // Async user lookup wrapped in a promise chain so we can call next()
  db.select()
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .then(([user]) => {
      if (!user || user.status !== "active") {
        res.status(401).json({ error: "User not found or inactive" });
        return;
      }
      req.user = {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        systemRole: user.systemRole,
        status: user.status,
      };
      next();
    })
    .catch((err: unknown) => {
      console.error("[authMiddleware] DB error:", err);
      res.status(500).json({ error: "Authentication error" });
    });
}

/** Require auth — 401 if no user attached. */
export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  next();
}

/** Require superadmin system role. */
export function requireSuperAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  if (req.user.systemRole !== "superadmin") {
    res.status(403).json({ error: "Superadmin access required" });
    return;
  }
  next();
}
