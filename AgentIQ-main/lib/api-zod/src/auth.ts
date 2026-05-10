import { z } from "zod";

// ── Permission constants (single source of truth for frontend + backend) ───────
export const PERMISSIONS = {
  // Contacts
  CONTACTS_READ: "contacts:read",
  CONTACTS_WRITE: "contacts:write",
  CONTACTS_DELETE: "contacts:delete",
  CONTACTS_EXPORT: "contacts:export",

  // Pipelines & Deals
  PIPELINE_READ: "pipeline:read",
  PIPELINE_WRITE: "pipeline:write",
  PIPELINE_DELETE: "pipeline:delete",

  // Flows
  FLOWS_READ: "flows:read",
  FLOWS_WRITE: "flows:write",
  FLOWS_DELETE: "flows:delete",
  FLOWS_EXECUTE: "flows:execute",

  // Inbox / Conversations
  INBOX_READ: "inbox:read",
  INBOX_WRITE: "inbox:write",

  // Calendar / Appointments
  CALENDAR_READ: "calendar:read",
  CALENDAR_WRITE: "calendar:write",

  // Integrations
  INTEGRATIONS_READ: "integrations:read",
  INTEGRATIONS_WRITE: "integrations:write",

  // Social Planner
  SOCIAL_READ: "social:read",
  SOCIAL_WRITE: "social:write",

  // Reports
  REPORTS_READ: "reports:read",

  // Reviews
  REVIEWS_READ: "reviews:read",
  REVIEWS_WRITE: "reviews:write",

  // Forms / Email Templates
  FORMS_READ: "forms:read",
  FORMS_WRITE: "forms:write",

  // Team / Members
  MEMBERS_READ: "members:read",
  MEMBERS_WRITE: "members:write",
  MEMBERS_DELETE: "members:delete",

  // Billing (agency-level)
  BILLING_READ: "billing:read",
  BILLING_MANAGE: "billing:manage",

  // Audit logs
  AUDIT_READ: "audit:read",

  // Agency management (superadmin + agency owner)
  AGENCY_MANAGE: "agency:manage",
  AGENCY_SUBSCRIPTION: "agency:subscription",
  AGENCY_SECURITY: "agency:security",

  // Product management (superadmin)
  PRODUCTS_MANAGE: "products:manage",
  PRODUCTS_ASSIGN: "products:assign",

  // Admin — only superadmin
  ADMIN_ALL: "admin:all",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

// ── Account role default grant map (shared frontend + backend) ────────────────
// Mirrors ACCOUNT_ROLE_GRANTS in artifacts/api-server/src/lib/auth/permissions.ts.
// Only account-level roles are exposed here; agency roles live server-side only.
export const ACCOUNT_ROLE_GRANTS: Record<string, readonly Permission[]> = {
  admin: [
    PERMISSIONS.CONTACTS_READ,
    PERMISSIONS.CONTACTS_WRITE,
    PERMISSIONS.CONTACTS_DELETE,
    PERMISSIONS.CONTACTS_EXPORT,
    PERMISSIONS.PIPELINE_READ,
    PERMISSIONS.PIPELINE_WRITE,
    PERMISSIONS.PIPELINE_DELETE,
    PERMISSIONS.FLOWS_READ,
    PERMISSIONS.FLOWS_WRITE,
    PERMISSIONS.FLOWS_DELETE,
    PERMISSIONS.FLOWS_EXECUTE,
    PERMISSIONS.INBOX_READ,
    PERMISSIONS.INBOX_WRITE,
    PERMISSIONS.CALENDAR_READ,
    PERMISSIONS.CALENDAR_WRITE,
    PERMISSIONS.INTEGRATIONS_READ,
    PERMISSIONS.INTEGRATIONS_WRITE,
    PERMISSIONS.SOCIAL_READ,
    PERMISSIONS.SOCIAL_WRITE,
    PERMISSIONS.REPORTS_READ,
    PERMISSIONS.REVIEWS_READ,
    PERMISSIONS.REVIEWS_WRITE,
    PERMISSIONS.FORMS_READ,
    PERMISSIONS.FORMS_WRITE,
    PERMISSIONS.MEMBERS_READ,
    PERMISSIONS.MEMBERS_WRITE,
    PERMISSIONS.AUDIT_READ,
  ],
  manager: [
    PERMISSIONS.CONTACTS_READ,
    PERMISSIONS.CONTACTS_WRITE,
    PERMISSIONS.PIPELINE_READ,
    PERMISSIONS.PIPELINE_WRITE,
    PERMISSIONS.FLOWS_READ,
    PERMISSIONS.FLOWS_WRITE,
    PERMISSIONS.FLOWS_EXECUTE,
    PERMISSIONS.INBOX_READ,
    PERMISSIONS.INBOX_WRITE,
    PERMISSIONS.CALENDAR_READ,
    PERMISSIONS.CALENDAR_WRITE,
    PERMISSIONS.INTEGRATIONS_READ,
    PERMISSIONS.SOCIAL_READ,
    PERMISSIONS.SOCIAL_WRITE,
    PERMISSIONS.REPORTS_READ,
    PERMISSIONS.REVIEWS_READ,
    PERMISSIONS.REVIEWS_WRITE,
    PERMISSIONS.FORMS_READ,
    PERMISSIONS.FORMS_WRITE,
    PERMISSIONS.MEMBERS_READ,
  ],
  agent: [
    PERMISSIONS.CONTACTS_READ,
    PERMISSIONS.CONTACTS_WRITE,
    PERMISSIONS.PIPELINE_READ,
    PERMISSIONS.PIPELINE_WRITE,
    PERMISSIONS.INBOX_READ,
    PERMISSIONS.INBOX_WRITE,
    PERMISSIONS.CALENDAR_READ,
    PERMISSIONS.CALENDAR_WRITE,
    PERMISSIONS.REVIEWS_READ,
  ],
  viewer: [
    PERMISSIONS.CONTACTS_READ,
    PERMISSIONS.PIPELINE_READ,
    PERMISSIONS.FLOWS_READ,
    PERMISSIONS.INBOX_READ,
    PERMISSIONS.CALENDAR_READ,
    PERMISSIONS.REPORTS_READ,
    PERMISSIONS.REVIEWS_READ,
    PERMISSIONS.FORMS_READ,
  ],
};

// Grouped for UI display
export const PERMISSION_GROUPS: Record<string, Permission[]> = {
  Contacts: [
    PERMISSIONS.CONTACTS_READ,
    PERMISSIONS.CONTACTS_WRITE,
    PERMISSIONS.CONTACTS_DELETE,
    PERMISSIONS.CONTACTS_EXPORT,
  ],
  Pipeline: [
    PERMISSIONS.PIPELINE_READ,
    PERMISSIONS.PIPELINE_WRITE,
    PERMISSIONS.PIPELINE_DELETE,
  ],
  Flows: [
    PERMISSIONS.FLOWS_READ,
    PERMISSIONS.FLOWS_WRITE,
    PERMISSIONS.FLOWS_DELETE,
    PERMISSIONS.FLOWS_EXECUTE,
  ],
  Inbox: [PERMISSIONS.INBOX_READ, PERMISSIONS.INBOX_WRITE],
  Calendar: [PERMISSIONS.CALENDAR_READ, PERMISSIONS.CALENDAR_WRITE],
  Integrations: [
    PERMISSIONS.INTEGRATIONS_READ,
    PERMISSIONS.INTEGRATIONS_WRITE,
  ],
  Social: [PERMISSIONS.SOCIAL_READ, PERMISSIONS.SOCIAL_WRITE],
  Reports: [PERMISSIONS.REPORTS_READ],
  Reviews: [PERMISSIONS.REVIEWS_READ, PERMISSIONS.REVIEWS_WRITE],
  Forms: [PERMISSIONS.FORMS_READ, PERMISSIONS.FORMS_WRITE],
  Members: [
    PERMISSIONS.MEMBERS_READ,
    PERMISSIONS.MEMBERS_WRITE,
    PERMISSIONS.MEMBERS_DELETE,
  ],
  Billing: [PERMISSIONS.BILLING_READ, PERMISSIONS.BILLING_MANAGE],
  Audit: [PERMISSIONS.AUDIT_READ],
  "Agency Management": [
    PERMISSIONS.AGENCY_MANAGE,
    PERMISSIONS.AGENCY_SUBSCRIPTION,
    PERMISSIONS.AGENCY_SECURITY,
  ],
  Products: [PERMISSIONS.PRODUCTS_MANAGE, PERMISSIONS.PRODUCTS_ASSIGN],
  Admin: [PERMISSIONS.ADMIN_ALL],
};

// ── Login ─────────────────────────────────────────────────────────────────────
export const loginBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});
export type LoginBody = z.infer<typeof loginBodySchema>;

// ── Register ──────────────────────────────────────────────────────────────────
export const registerBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
});
export type RegisterBody = z.infer<typeof registerBodySchema>;

// ── Refresh ───────────────────────────────────────────────────────────────────
export const refreshBodySchema = z.object({
  refreshToken: z.string().min(1),
});
export type RefreshBody = z.infer<typeof refreshBodySchema>;

// ── Change password ───────────────────────────────────────────────────────────
export const changePasswordBodySchema = z.object({
  currentPassword: z.string().min(8),
  newPassword: z.string().min(8),
});
export type ChangePasswordBody = z.infer<typeof changePasswordBodySchema>;

// ── Invite member ─────────────────────────────────────────────────────────────
export const inviteAgencyMemberBodySchema = z.object({
  email: z.string().email(),
  role: z.enum(["owner", "admin", "manager", "viewer"]),
  permissionsOverride: z.record(z.boolean()).optional(),
});
export type InviteAgencyMemberBody = z.infer<typeof inviteAgencyMemberBodySchema>;

export const inviteAccountMemberBodySchema = z.object({
  email: z.string().email(),
  role: z.enum(["admin", "manager", "agent", "viewer"]),
  permissionsOverride: z.record(z.boolean()).optional(),
});
export type InviteAccountMemberBody = z.infer<typeof inviteAccountMemberBodySchema>;

// ── Update member permissions ─────────────────────────────────────────────────
export const updateMemberPermissionsBodySchema = z.object({
  role: z.enum(["owner", "admin", "manager", "viewer", "agent"]).optional(),
  permissions: z.record(z.boolean()).optional(),
});
export type UpdateMemberPermissionsBody = z.infer<typeof updateMemberPermissionsBodySchema>;

// ── Forgot password ───────────────────────────────────────────────────────────
export const forgotPasswordBodySchema = z.object({
  email: z.string().email(),
});
export type ForgotPasswordBody = z.infer<typeof forgotPasswordBodySchema>;

// ── Reset password ────────────────────────────────────────────────────────────
export const resetPasswordBodySchema = z.object({
  token: z.string().min(1),
  newPassword: z.string().min(8),
});
export type ResetPasswordBody = z.infer<typeof resetPasswordBodySchema>;

// ── Create user (superadmin / agency admin) ───────────────────────────────────
const _validPermissionKeys = new Set(Object.values(PERMISSIONS));

export const createUserBodySchema = z.object({
  email: z.string().email(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  systemRole: z.enum(["superadmin", "user"]).default("user"),
  temporaryPassword: z.string().min(8).optional(),
  // Agency membership
  agencyId: z.number().int().positive().optional(),
  agencyRole: z.enum(["owner", "admin", "manager", "viewer"]).optional(),
  // Sub-account membership (single, legacy — kept for backward compat)
  accountId: z.number().int().positive().optional(),
  accountRole: z.enum(["admin", "manager", "agent", "viewer"]).optional(),
  // Sub-account membership (multiple, preferred)
  accountAssignments: z.array(z.object({
    accountId: z.number().int().positive(),
    accountRole: z.enum(["admin", "manager", "agent", "viewer"]),
    // Deltas only — keys not present inherit from role default
    permissionOverrides: z.record(z.string(), z.boolean())
      .refine(
        (overrides) => Object.keys(overrides).every((k) => _validPermissionKeys.has(k as Permission)),
        { message: "permissionOverrides contains invalid permission keys" },
      )
      .optional(),
    visiblePipelineIds: z.array(z.number().int()).nullable().optional(),
    visibleContactTags: z.array(z.string()).nullable().optional(),
  })).optional(),
});
export type CreateUserBody = z.infer<typeof createUserBodySchema>;

// ── Update user (superadmin) ──────────────────────────────────────────────────
export const updateUserBodySchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  systemRole: z.enum(["superadmin", "user"]).optional(),
  status: z.enum(["active", "inactive", "suspended"]).optional(),
});
export type UpdateUserBody = z.infer<typeof updateUserBodySchema>;

// ── Update own profile ────────────────────────────────────────────────────────
export const updateProfileBodySchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  phone: z.string().optional(),
});
export type UpdateProfileBody = z.infer<typeof updateProfileBodySchema>;

// ── Add / update agency membership (superadmin) ───────────────────────────────
export const addAgencyMembershipBodySchema = z.object({
  agencyId: z.number().int().positive(),
  role: z.enum(["owner", "admin", "manager", "viewer"]),
  permissions: z.record(z.boolean()).optional(),
});
export type AddAgencyMembershipBody = z.infer<typeof addAgencyMembershipBodySchema>;

export const updateAgencyMembershipBodySchema = z.object({
  role: z.enum(["owner", "admin", "manager", "viewer"]).optional(),
  permissions: z.record(z.boolean()).optional(),
});
export type UpdateAgencyMembershipBody = z.infer<typeof updateAgencyMembershipBodySchema>;

// ── Add / update account membership (superadmin) ──────────────────────────────
export const addAccountMembershipBodySchema = z.object({
  accountId: z.number().int().positive(),
  role: z.enum(["admin", "manager", "agent", "viewer"]),
  permissions: z.record(z.boolean()).optional(),
  visiblePipelineIds: z.array(z.number().int()).nullable().optional(),
  visibleContactTags: z.array(z.string()).nullable().optional(),
});
export type AddAccountMembershipBody = z.infer<typeof addAccountMembershipBodySchema>;

export const updateAccountMembershipBodySchema = z.object({
  role: z.enum(["admin", "manager", "agent", "viewer"]).optional(),
  permissions: z.record(z.boolean()).optional(),
  visiblePipelineIds: z.array(z.number().int()).nullable().optional(),
  visibleContactTags: z.array(z.string()).nullable().optional(),
});
export type UpdateAccountMembershipBody = z.infer<typeof updateAccountMembershipBodySchema>;

// ── Audit log query ───────────────────────────────────────────────────────────
export const auditLogQuerySchema = z.object({
  userId: z.coerce.number().optional(),
  agencyId: z.coerce.number().optional(),
  accountId: z.coerce.number().optional(),
  entityType: z.string().optional(),
  action: z.string().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(200).default(50),
});
export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;
