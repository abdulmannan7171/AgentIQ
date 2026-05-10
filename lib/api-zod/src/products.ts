import { z } from "zod";

// ── Product module definition (shared frontend + backend) ────────────────────

export const productModuleDefinitionSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  description: z.string().default(""),
  icon: z.string().default("box"),
  isDefault: z.boolean().default(true),
  requiredModules: z.array(z.string()).default([]),
});

export type ProductModuleDefinition = z.infer<typeof productModuleDefinitionSchema>;

// ── Create product (superadmin) ──────────────────────────────────────────────

export const createProductBodySchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  name: z.string().min(1).max(100),
  description: z.string().default(""),
  icon: z.string().default("box"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Must be a hex color").default("#6366f1"),
  category: z.enum(["core", "addon", "integration"]).default("core"),
  requiredProducts: z.array(z.string()).default([]),
  defaultModules: z.array(productModuleDefinitionSchema).default([]),
  modules: z.array(z.string()).default([]),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
});

export type CreateProductBody = z.infer<typeof createProductBodySchema>;

// ── Update product (superadmin) ──────────────────────────────────────────────

export const updateProductBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().optional(),
  icon: z.string().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Must be a hex color").optional(),
  category: z.enum(["core", "addon", "integration"]).optional(),
  requiredProducts: z.array(z.string()).optional(),
  defaultModules: z.array(productModuleDefinitionSchema).optional(),
  modules: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export type UpdateProductBody = z.infer<typeof updateProductBodySchema>;

// ── Product permission declaration ───────────────────────────────────────────

export const createProductPermissionBodySchema = z.object({
  permissionKey: z
    .string()
    .min(1)
    .regex(/^[a-z0-9_]+:[a-z0-9_]+(:[a-z0-9_]+)*$/, "Must be colon-separated namespace"),
  name: z.string().min(1).max(100),
  description: z.string().default(""),
  category: z.string().default("general"),
  isDefault: z.boolean().default(true),
});

export type CreateProductPermissionBody = z.infer<typeof createProductPermissionBodySchema>;

// ── Agency product assignment ────────────────────────────────────────────────

export const upsertAgencyProductBodySchema = z.object({
  isEnabled: z.boolean().optional(),
  featureRestrictions: z.record(z.unknown()).optional(),
  config: z.record(z.unknown()).optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

export type UpsertAgencyProductBody = z.infer<typeof upsertAgencyProductBodySchema>;

// ── Module toggle ────────────────────────────────────────────────────────────

export const toggleModuleBodySchema = z.object({
  isEnabled: z.boolean(),
  config: z.record(z.unknown()).optional(),
});

export type ToggleModuleBody = z.infer<typeof toggleModuleBodySchema>;

// ── Agency product settings ──────────────────────────────────────────────────

export const updateProductSettingsBodySchema = z.object({
  settings: z.record(z.unknown()),
});

export type UpdateProductSettingsBody = z.infer<typeof updateProductSettingsBodySchema>;

// ── User product permission override ─────────────────────────────────────────

export const setUserProductPermissionsBodySchema = z.object({
  permissions: z.array(
    z.object({
      permissionKey: z.string().min(1),
      granted: z.boolean(),
    }),
  ),
});

export type SetUserProductPermissionsBody = z.infer<typeof setUserProductPermissionsBodySchema>;

// ── Product permission constants (product-scoped) ────────────────────────────
// These follow the pattern {product}:{resource}:{action}

export const PRODUCT_PERMISSIONS = {
  // CRM product permissions
  CRM_ACCESS: "crm:access",
  CRM_ACCOUNTS_READ: "crm:accounts:read",
  CRM_ACCOUNTS_WRITE: "crm:accounts:write",
  CRM_CONTACTS_READ: "crm:contacts:read",
  CRM_CONTACTS_WRITE: "crm:contacts:write",
  CRM_CONTACTS_DELETE: "crm:contacts:delete",
  CRM_PIPELINE_READ: "crm:pipeline:read",
  CRM_PIPELINE_WRITE: "crm:pipeline:write",
  CRM_FLOWS_READ: "crm:flows:read",
  CRM_FLOWS_WRITE: "crm:flows:write",
  CRM_INBOX_READ: "crm:inbox:read",
  CRM_INBOX_WRITE: "crm:inbox:write",
  CRM_CALENDAR_READ: "crm:calendar:read",
  CRM_CALENDAR_WRITE: "crm:calendar:write",
  CRM_SOCIAL_READ: "crm:social:read",
  CRM_SOCIAL_WRITE: "crm:social:write",
  CRM_REPORTS_READ: "crm:reports:read",
  CRM_SETTINGS_READ: "crm:settings:read",
  CRM_SETTINGS_WRITE: "crm:settings:write",

  // POS product permissions
  POS_ACCESS: "pos:access",
  POS_INVENTORY_READ: "pos:inventory:read",
  POS_INVENTORY_WRITE: "pos:inventory:write",
  POS_ORDERS_READ: "pos:orders:read",
  POS_ORDERS_WRITE: "pos:orders:write",
  POS_REGISTERS_READ: "pos:registers:read",
  POS_REGISTERS_WRITE: "pos:registers:write",
  POS_PAYMENTS_READ: "pos:payments:read",
  POS_PAYMENTS_WRITE: "pos:payments:write",
  POS_CUSTOMERS_READ: "pos:customers:read",
  POS_CUSTOMERS_WRITE: "pos:customers:write",
  POS_REPORTS_READ: "pos:reports:read",
  POS_SETTINGS_READ: "pos:settings:read",
  POS_SETTINGS_WRITE: "pos:settings:write",
} as const;

export type ProductPermissionKey =
  (typeof PRODUCT_PERMISSIONS)[keyof typeof PRODUCT_PERMISSIONS];
