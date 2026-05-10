# AUTH.md — User Management & Sub-Account Assignment

Backend business logic reference for authentication, role resolution, and permission overrides.
Covers the full stack from JWT issuance through RBAC enforcement.

---

## 1. Three-Tier Identity Model

Every permission check flows through three nested layers.

```
Platform  →  users.system_role
  └── Agency  →  agency_members.role
        └── Account (Sub-Account)  →  account_members.role
```

A single `users` row can simultaneously hold:
- A **system role** (`superadmin` or `user`)
- One or more **agency memberships** (`agency_members` rows)
- One or more **account memberships** (`account_members` rows)

Layers are evaluated top-down. `superadmin` short-circuits the entire chain.

---

## 2. `users` Table — Platform Identity

| Column | Type | Purpose |
|---|---|---|
| `system_role` | `enum('superadmin','user')` | Platform-level gate. `superadmin` bypasses every check below. |
| `status` | `enum('active','inactive','suspended')` | Checked first — inactive/suspended users receive an empty permission set. |
| `password_hash` | `text` | bcrypt, cost 12. |
| `is_temporary_password` | `boolean` | True on creation. User is prompted to change on first login. |
| `last_login_at` | `timestamp` | Updated on each successful token refresh. |

**Superadmin** is a true bypass — the RBAC engine short-circuits immediately, returns the full permission set, and never queries membership tables.

---

## 3. JWT Session Model

```
POST /auth/login
  → access token  (15 min, HS256, payload: { sub, email, role })
  + refresh token (30 days, opaque 64-byte hex, stored as SHA-256 hash in user_sessions)
```

**Access token payload:**
```json
{ "sub": "42", "email": "user@example.com", "role": "user" }
```

**Refresh token storage:**
- Raw token sent to client once, never stored in plain text.
- DB stores `SHA-256(raw_token)`. Validation uses `timingSafeEqual`.

**`authMiddleware` chain (every protected route):**
1. Extract `Authorization: Bearer <token>`
2. Verify JWT signature + expiry
3. Fetch live `users` row (catches status changes mid-session)
4. Attach as `req.user` or return `401`

**`AUTH_BYPASS=true`** (dev only) — skips the header requirement, attaches the first superadmin. Never enable in production.

**Session revocation** — sets `user_sessions.is_revoked = true`. The next refresh attempt fails immediately.

---

## 4. Agency Membership — `agency_members`

One row per user per agency. Enforced by a `UNIQUE(agency_id, user_id)` constraint.

| Column | Type | Notes |
|---|---|---|
| `agency_id` | `integer FK` | References `agencies` |
| `user_id` | `integer FK` | References `users` |
| `role` | `enum` | `owner / admin / manager / viewer` |
| `permissions` | `jsonb` | `Record<string, boolean>` — per-permission deltas from role default |
| `is_accepted` | `boolean` | `false` = pending invite. Only accepted rows count in permission resolution. |
| `invited_by_user_id` | `integer FK` | Audit trail — who created the membership |

Memberships created by a superadmin via the admin panel are set `is_accepted = true` immediately (no email flow). The InviteMemberModal flow creates rows with `is_accepted = false` until the invitee accepts.

---

## 5. Account (Sub-Account) Membership — `account_members`

One row per user per account. Enforced by a `UNIQUE(account_id, user_id)` constraint.
A user can hold **multiple rows** — one for each account they are assigned to.

| Column | Type | Notes |
|---|---|---|
| `account_id` | `integer FK` | References `accounts` |
| `user_id` | `integer FK` | References `users` |
| `role` | `enum` | `admin / manager / agent / viewer` |
| `permissions` | `jsonb` | `Record<string, boolean>` — per-permission deltas from role default |
| `visible_pipeline_ids` | `jsonb` | `number[] \| null` — `null` = no restriction; array = scoped to listed pipeline IDs only |
| `visible_contact_tags` | `jsonb` | `string[] \| null` — same scoping pattern for contact tags |
| `is_accepted` | `boolean` | Same invite-flow logic as agency |
| `invited_by_user_id` | `integer FK` | Audit trail |

---

## 6. Permission Constants

Defined once in `lib/api-zod/src/auth.ts` and imported by both the API server and the CRM frontend — single source of truth.

| Group | Permissions |
|---|---|
| Contacts | `contacts:read/write/delete/export` |
| Pipeline | `pipeline:read/write/delete` |
| Flows | `flows:read/write/delete/execute` |
| Inbox | `inbox:read/write` |
| Calendar | `calendar:read/write` |
| Integrations | `integrations:read/write` |
| Social | `social:read/write` |
| Reports | `reports:read` |
| Reviews | `reviews:read/write` |
| Forms | `forms:read/write` |
| Members | `members:read/write/delete` |
| Billing | `billing:read/manage` |
| Audit | `audit:read` |
| Admin | `admin:all` |

---

## 7. Role Default Grant Maps

Defined in `artifacts/api-server/src/lib/auth/permissions.ts`.
These are the baseline permissions a role receives before any overrides are applied.

### Agency Roles

| Role | What it includes |
|---|---|
| `owner` | Every permission — full platform access within the agency |
| `admin` | All core modules including billing:read, audit:read, members:write. No billing:manage. |
| `manager` | Read + write on contacts, pipeline, flows, inbox, calendar, social, reviews, forms. No deletes, no billing, no audit. |
| `viewer` | Read-only across all modules |

### Account Roles

| Role | What it includes |
|---|---|
| `admin` | Full account access — contacts, pipeline, flows, inbox, calendar, integrations, social, reviews, forms, members:write, audit:read |
| `manager` | Read + write on core modules. No deletes, no integrations:write, no billing, no audit. |
| `agent` | Contacts, pipeline, inbox, calendar, reviews. No flows, no social, no reports, no members. |
| `viewer` | Read-only — contacts, pipeline, flows, inbox, calendar, reports, reviews, forms. No write access. |

---

## 8. Permission Resolution — Step by Step

Called on every route that gates a specific action: `resolveUserPermissions(userId, ctx)`.

```
ctx = { agencyId?: number, accountId?: number }
```

### Step 1 — Status Gate
```
user.status !== 'active'  →  return empty Set  (all access denied)
```

### Step 2 — Superadmin Short-Circuit
```
user.system_role === 'superadmin'  →  return ALL permissions  (skip steps 3–4)
```

### Step 3 — Load Role Default Grants
Look up the membership row matching the `ctx` passed in:
- `ctx.agencyId` → query `agency_members` → `getAgencyRoleGrants(member.role)` → seed `effective` Set
- `ctx.accountId` → query `account_members` → `getAccountRoleGrants(member.role)` → seed `effective` Set

Only **accepted** rows (`is_accepted = true`) are used.

### Step 4 — Apply JSONB Overrides
Iterate `member.permissions` (the JSONB column):

```
for each [permission_key, granted_bool] in member.permissions:
  granted_bool === true   →  effective.add(permission_key)    // explicit grant
  granted_bool === false  →  effective.delete(permission_key) // explicit revoke
```

A `true` override elevates beyond the role default (e.g. give a `viewer` the `contacts:write` permission without changing their role).
A `false` override restricts below the role default (e.g. strip `members:write` from an `admin`).

### Result
`effective` is a `Set<Permission>`. Callers use `hasPermission(userId, perm, ctx)` to check membership.

> Permissions are **never cached across requests** — intentional security decision. Membership changes (role edits, revocations) take effect on the next request without requiring re-authentication.

---

## 9. Override Storage Format

The `permissions` JSONB column stores **only deltas from the role default**, not the full effective set.

```json
{
  "contacts:delete": true,
  "members:write": false
}
```

| Value | Meaning |
|---|---|
| Key absent | Inherit from role default |
| `true` | Explicitly granted — even if role does not include it |
| `false` | Explicitly revoked — even if role normally includes it |

This keeps the stored object small. Only intentional deviations are recorded.

---

## 10. Access Gates (canAccessAgency / canAccessAccount)

Binary "can this user see this resource at all" checks — evaluated before permission resolution.

### `canAccessAgency(userId, agencyId)`
1. Superadmin → `true`
2. Any `agency_members` row exists for this user + agency → `true`
3. Otherwise → `false`

### `canAccessAccount(userId, accountId)`
1. Superadmin → `true`
2. Direct `account_members` row exists → `true`
3. **Agency-inherited**: look up `accounts.agency_id`, then check if the user is an agency member of that agency → `true`
4. Otherwise → `false`

Agency-inherited access means an **Agency Owner/Admin/Manager automatically reaches all sub-accounts under their agency** without needing a direct `account_members` row. Their permissions within that account are resolved from their agency-level role and overrides.

---

## 11. The Five UI Roles and Their DB Writes

The Create User form maps five choices to database rows:

| UI Role | `users.system_role` | `agency_members` row | `account_members` rows |
|---|---|---|---|
| Superadmin | `superadmin` | — | — |
| Agency Owner | `user` | `role='owner'`, accepted | — |
| Agency Admin | `user` | `role='admin'`, accepted | — (optional one) |
| Agency Manager | `user` | `role='manager'`, accepted (optional) | — (optional one) |
| User | `user` | — | **One or more**, each accepted |

`User` is the only role that operates exclusively at the account level. It receives no agency membership row and therefore no agency-inherited access. It must be explicitly assigned to every account it needs to reach.

---

## 12. Multi-Account Assignment (User Role)

When creating a `User`, the API accepts an array of account assignments:

```json
{
  "systemRole": "user",
  "accountAssignments": [
    { "accountId": 12, "accountRole": "agent" },
    { "accountId": 17, "accountRole": "viewer" }
  ]
}
```

The handler loops through `accountAssignments` and inserts one `account_members` row per entry with `is_accepted = true`. `onConflictDoNothing` prevents duplicates if the user already holds a membership for that account.

The API also accepts legacy single-assignment fields (`accountId` + `accountRole`) for backward compatibility. `accountAssignments` takes precedence when both are present.

---

## 13. Full Request Auth Chain

```
Inbound request
  │
  ├─ authMiddleware          Verify JWT → fetch live users row → attach req.user
  │                          401 if token invalid, expired, or user inactive
  │
  ├─ requireAuth             401 if req.user is null (AUTH_BYPASS path)
  │
  ├─ requireSuperAdmin       403 if systemRole !== 'superadmin'
  │  (admin routes only)
  │
  └─ Route handler
       │
       ├─ canAccessAgency / canAccessAccount    Binary access gate → 403 if denied
       │
       └─ resolveUserPermissions(userId, ctx)   Returns Set<Permission>
            └─ hasPermission(permission, ctx)   Boolean for specific action → 403 if false
```

---

## 14. Key Files

| File | Role |
|---|---|
| `lib/api-zod/src/auth.ts` | `PERMISSIONS` constants + `PERMISSION_GROUPS` (shared frontend + backend) |
| `artifacts/api-server/src/lib/auth/permissions.ts` | Role default grant maps (`AGENCY_ROLE_GRANTS`, `ACCOUNT_ROLE_GRANTS`) |
| `artifacts/api-server/src/lib/auth/rbac.ts` | `resolveUserPermissions`, `canAccessAgency`, `canAccessAccount`, `hasPermission` |
| `artifacts/api-server/src/lib/auth/jwt.ts` | `signAccessToken`, `verifyAccessToken`, `generateRefreshToken`, `hashRefreshToken` |
| `artifacts/api-server/src/lib/auth/audit.ts` | Audit log writer (`writeAuditLog`, `buildMutationAudit`) |
| `artifacts/api-server/src/middlewares/authMiddleware.ts` | `authMiddleware`, `requireAuth`, `requireSuperAdmin` |
| `artifacts/api-server/src/routes/users.ts` | Admin CRUD for users + multi-account assignment on creation |
| `lib/db/src/schema/users.ts` | `users` table schema |
| `lib/db/src/schema/agency_members.ts` | `agency_members` table schema |
| `lib/db/src/schema/account_members.ts` | `account_members` table schema |
