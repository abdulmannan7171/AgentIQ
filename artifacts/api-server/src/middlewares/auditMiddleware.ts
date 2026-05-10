/**
 * auditMiddleware — automatic audit logging for ALL mutations (POST/PATCH/DELETE).
 *
 * Architecture:
 *   - Wraps res.json() to intercept the response body as the "after" snapshot
 *   - For PATCH/DELETE, the route handler should call req.captureAuditBefore(record)
 *     before mutating, to store the "before" snapshot
 *   - The middleware then writes the audit log after the response is sent
 *
 * This is mounted globally on all mutating routes via app.use(), so every
 * POST/PATCH/DELETE is audited without touching individual route files.
 *
 * Routes can opt out by calling req.skipAudit() in the handler.
 */

import type { Request, Response, NextFunction } from "express";
import { writeAuditLog, buildMutationAudit } from "../lib/auth/audit.js";

// Extend Request with audit helpers
declare global {
  namespace Express {
    interface Request {
      /** Call before mutation to snapshot the existing record. */
      captureAuditBefore: (record: Record<string, unknown> | null) => void;
      /** Call to skip audit logging for this request (e.g. health checks). */
      skipAudit: () => void;
      _auditBefore: Record<string, unknown> | null;
      _auditSkip: boolean;
      _auditMeta: {
        action?: string;
        entityType?: string;
        entityId?: string;
        description?: string;
      };
      /** Override resolved audit metadata from the route handler. */
      setAuditMeta: (meta: {
        action?: string;
        entityType?: string;
        entityId?: string | number;
        description?: string;
      }) => void;
    }
  }
}

function deriveEntityType(path: string, method: string): string {
  // Extract resource name from path, e.g. /api/accounts/6/contacts → contact
  const segments = path.replace(/^\/api\//, "").split("/");
  // Walk segments to find meaningful resource names
  const knownResources: Record<string, string> = {
    contacts: "contact",
    flows: "flow",
    deals: "deal",
    conversations: "conversation",
    appointments: "appointment",
    integrations: "integration",
    reviews: "review",
    forms: "form",
    calendars: "calendar",
    pipelines: "pipeline",
    memberships: "membership",
    "email-templates": "email_template",
    "social-posts": "social_post",
    agencies: "agency",
    accounts: "account",
    members: "member",
    sessions: "session",
  };

  for (let i = segments.length - 1; i >= 0; i--) {
    const seg = segments[i];
    if (seg && knownResources[seg]) return knownResources[seg];
  }
  return segments[segments.length - 1] ?? "unknown";
}

function deriveAction(method: string, entityType: string): string {
  switch (method.toUpperCase()) {
    case "POST":   return `${entityType}.create`;
    case "PATCH":
    case "PUT":    return `${entityType}.update`;
    case "DELETE": return `${entityType}.delete`;
    default:       return `${entityType}.mutate`;
  }
}

function deriveEntityId(req: Request): string | undefined {
  // Common param names for entity IDs
  const idParams = [
    "contactId", "flowId", "dealId", "appointmentId", "conversationId",
    "id", "templateId", "formId", "memberId", "sessionId",
  ];
  for (const p of idParams) {
    const v = req.params[p];
    if (v) return String(v);
  }
  return undefined;
}

export function auditMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  // Only audit mutating methods
  const method = req.method.toUpperCase();
  if (!["POST", "PATCH", "PUT", "DELETE"].includes(method)) {
    next();
    return;
  }

  // Initialize audit state on request
  req._auditBefore = null;
  req._auditSkip = false;
  req._auditMeta = {};

  req.captureAuditBefore = (record) => {
    req._auditBefore = record;
  };
  req.skipAudit = () => {
    req._auditSkip = true;
  };
  req.setAuditMeta = (meta) => {
    req._auditMeta = {
      ...req._auditMeta,
      action: meta.action,
      entityType: meta.entityType,
      entityId: meta.entityId !== undefined ? String(meta.entityId) : undefined,
      description: meta.description,
    };
  };

  // Intercept res.json to capture the response body
  const originalJson = res.json.bind(res);
  res.json = function (body: unknown) {
    // Only log after a successful response
    if (!req._auditSkip && res.statusCode < 400) {
      const entityType = req._auditMeta.entityType ?? deriveEntityType(req.path, method);
      const action = req._auditMeta.action ?? deriveAction(method, entityType);
      const entityId = req._auditMeta.entityId ?? deriveEntityId(req);

      const after = (method === "DELETE")
        ? null
        : (body && typeof body === "object" ? body as Record<string, unknown> : null);

      writeAuditLog(
        buildMutationAudit({
          userId: req.user?.id ?? null,
          agencyId: req.params["agencyId"] ? parseInt(String(req.params["agencyId"]), 10) : null,
          accountId: req.params["accountId"] ? parseInt(String(req.params["accountId"]), 10) : null,
          action,
          entityType,
          entityId: entityId ?? "unknown",
          before: req._auditBefore,
          after,
          ipAddress: (req.ip ?? req.socket?.remoteAddress),
          userAgent: String(req.headers["user-agent"] ?? ""),
        }),
      );
    }
    return originalJson(body);
  };

  next();
}
