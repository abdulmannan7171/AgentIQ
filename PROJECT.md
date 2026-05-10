# AgentIQ CRM — Project Documentation

> Canonical reference for architecture, data model, business logic, and conventions.
> Last updated: 2026-05-04.

---

## Project Overview

AgentIQ is a **multi-tenant SaaS CRM platform** structured as an **agency → account** hierarchy. Agencies manage multiple client accounts; each account is a fully-featured CRM workspace with contacts, pipeline, inbox, calendar, flows (automations), social planner, reviews, and reporting.

**Product layer (top-level entry point):**

After login, users land at `/products` — a tile dashboard showing the products their agencies have been granted access to. Each product is a self-contained app (e.g. CRM, POS). Selecting a product navigates to `/products/:slug` where a per-product router handles the rest.

**Five product surfaces:**

| Surface | URL prefix | Audience |
|---|---|---|
| Product Dashboard | `/products` | All authenticated users — product picker |
| Agency Dashboard | `/agency/:agencyId/*` | Agency operators managing client accounts |
| Account CRM | `/accounts/:id/*` | End-users of a specific client account |
| POS Module | `/products/pos/*` | Point-of-sale catalog, orders, register sessions |
| Admin Portal | `/admin/*` | Superadmins managing all agencies/users |

The system is **niche-aware**: accounts are tagged `home_services` or `med_spa`, which gates features throughout the CRM and API.

---

## Repository Structure

Pnpm monorepo with two top-level categories:

```
artifacts/          Runnable applications
  api-server/       Express 5 backend (port 8080)
  agentiq-crm/      React 19 + Vite CRM frontend (port 5173)
  mockup-sandbox/   UI prototype sandbox (port 5174)

lib/                Shared libraries
  db/               Drizzle ORM schema + PostgreSQL client
  api-zod/          Zod validators (shared by API and frontend)
  api-client-react/ Orval-generated TanStack Query hooks (legacy)
  api-spec/         OpenAPI 3.1.0 spec + Orval codegen config
```

**Shared version catalog** (`pnpm-workspace.yaml`): React 19.1.0, Tailwind 4, Zod, Drizzle ORM, Vite 7.

---

## Architecture

### Request Flow

```
Browser
  └─ Vite dev proxy (/api, /uploads → :8080)
       └─ Express 5 (app.ts)
            ├─ pino-http logging + rate limiting + CORS
            ├─ Static /uploads (multer media)
            ├─ Middleware chain: auth → tenancy → permission → audit
            └─ 22 Express routers mounted under /api
                 └─ Drizzle ORM → PostgreSQL 16
```

### Frontend Routing

**Router:** Wouter (not React Router).

**Four layouts:**
- `AgencyLayout` — dark mission-control sidebar with account selector
- `AccountLayout` — per-account nav with workspace switcher; supports `fullBleed` prop for Inbox and Calendar pages
- `AdminLayout` — superadmin-only shell
- `PosLayout` — dedicated POS module layout with dark sidebar and themed main area

**Builder pages** (`AccountFlowBuilder`, `EmailBuilder`, `FormBuilder`) render with no layout wrapper at all.

**Utility pages (no layout wrapper):** `SelectAccountPage` (`/select-account`) — account picker for users with multiple account memberships.

**Auth context** (`src/lib/auth/AuthProvider.tsx`) provides `useAuth()` with: `isAuthenticated`, `user`, `isSuperAdmin`, `agencies[]`, `accounts[]`, `loading`. On `/` the app smart-redirects based on memberships: superadmin → `/admin/agencies`, single agency → `/agency/:id/dashboard`, multiple agencies → `/products/crm`, single account → `/accounts/:id`, multiple accounts → `/select-account`, no memberships → `/products`.

**Route protection guards** (defined inline in `App.tsx`):
- `RequireAdminRole` — guards `/admin/*`; allows superadmin or agency owner/admin
- `RequireAgencyAccess` — guards `/agency/:agencyId/*`; allows superadmin or agency members
- `RequireAccountAccess` — guards `/accounts/:id/*`; allows superadmin, account members, or agency owner/admin
- `RequireSuperAdmin` — guards platform-level routes (e.g. `/admin/products`); superadmin only

**Product routing** — `/products` is the post-login landing page for non-admin users. Each product slug maps to a dedicated router component:
- `/products` → `ProductDashboard` — fetches `GET /api/products`, renders product tiles
- `/products/crm` → `CrmProductRouter` — shows the user's agencies or accounts to pick from, then drops into `/agency/:id/dashboard`
- `/products/pos` → `PosProductRouter` — full POS module with nested routes (dashboard, inventory, orders, register sessions)
- Adding a new product requires a new router component + a `<Route>` in `App.tsx`

### Data Fetching Pattern

Each page component defines a local `apiFetch<T>(path, options?)` helper and calls it directly. The codegen hooks in `@workspace/api-client-react` are **legacy** — do not use them in new pages.

---

## Modules & Components

### API Server (`artifacts/api-server`)

**Entry:** `src/index.ts` starts Express, then calls `setInterval(runPendingExecutions, 10_000)`.

**App setup** (`src/app.ts`): CORS, rate limiting (`express-rate-limit`), structured logging (`pino-http` with correlation IDs), static `/uploads` serving.

**Route registry** (`src/routes/index.ts`) mounts 23+ routers:

| Router file | Responsibility |
|---|---|
| `health.ts` | `GET /healthz` liveness probe |
| `auth.ts` | Register, login, logout, refresh, /me, password change/reset, member CRUD, audit logs |
| `admin.ts` | Superadmin agency/user operations |
| `accounts.ts` | Account CRUD |
| `agency.ts` | Agency-level stats, pulse, inbox aggregation, flows, reports |
| `contacts.ts` | Contact CRUD with filtering/search/tagging |
| `pipeline.ts` | Pipeline definitions + deal management |
| `inbox.ts` | Conversation threading and message sending |
| `flows.ts` | Flow CRUD + enrollment + webhook triggers |
| `integrations.ts` | Global integration credentials (Twilio, Mailgun, etc.) |
| `account-integrations.ts` | Per-account OAuth / credential binding |
| `oauth.ts` | OAuth callback handling (Facebook, Google, etc.) |
| `calendar.ts` | Calendar settings + appointment CRUD |
| `reviews.ts` | Review management and AI response |
| `reports.ts` | Analytics aggregations |
| `pulse.ts` | AI activity event log |
| `niche.ts` | `seasonal-forecast` (Home Services), `memberships` (Med Spa) |
| `social.ts` | Social connection management + post scheduling |
| `email-templates.ts` | Email template CRUD |
| `forms.ts` | Form builder CRUD + public submission endpoint |
| `media.ts` | File upload via multer → `/uploads` |
| `hashtag-groups.ts` | Named hashtag collections |
| `users.ts` | User self-service + admin user management |
| `products.ts` | Product catalog CRUD + agency ↔ product assignment management |
| `pos.ts` | POS module: catalog, orders, register sessions, payments, customer search |
| `docs.ts` | Scalar API documentation UI |

**Error format:** All error responses use `{ error: string }` — never `{ message: string }`.

**Express 5 constraint:** All route handlers typed as `Promise<void>`.

---

### CRM Frontend (`artifacts/agentiq-crm`)

**50+ pages** organized in `src/pages/{admin,agency,account}/`.

**Key page groups:**

*Admin:* `AdminOverview`, `AdminAgencies`, `AdminMembersPage`, `CreateUserPage`, `AdminUserDetailPage`, `AdminProducts` (superadmin-only via `RequireSuperAdmin`)

*Products (top-level, no layout wrapper):* `ProductDashboard` (`/products`), `CrmProductRouter` (`/products/crm`), `PosProductRouter` (`/products/pos`)

*POS (nested under `/products/pos`, uses `PosLayout`):* `PosDashboard`, `AllMedicines` (inventory catalog), `AddInventory`, `LowStock` (low stock alerts), `Expired` (expired inventory tracking)

*Agency:* `AgencyDashboard`, `AgencyAccounts`, `AgencyProspecting`, `AgencyTeam`, `AgencyMembersPage`, `AgencyAuditLogs`, `AgencyAuthorization`, `AgencyLaunchpad`, `AgencyWhiteLabel`, `AgencyBilling`, `AgencyStripe`, `AgencyProfile`, `AgencyCompany`

*Account (core):* `AccountDashboard`, `AccountContacts`, `ContactDetailPage`, `AccountPipeline`, `AccountInbox`, `AccountFlows`, `AccountCalendar`, `AccountReviews`, `AccountReports`, `AccountPulse`, `AccountMemberships`, `AccountIntegrations`

*Account (builders — no layout wrapper):* `AccountFlowBuilder`, `EmailBuilder`, `FormBuilder`

*Account (settings):* `AccountSettings`, `CalendarSettingsPage`, `AccountMyStaff`, `AccountCustomFields`, `AccountCustomValues`, `AccountTags`, `AccountPrivateIntegrations`, `AccountMembersPage`, `AccountAuditLogs`

*Account (social & content):* `AccountSocialPlanner`, `AccountEmailTemplates`, `AccountForms`

**Component library** (`src/components/ui/`): 40+ Radix UI + shadcn/ui primitives (Button, Dialog, Dropdown, Form, Input, Select, Table, Tabs, Toast, Tooltip, etc.).

**Constraint:** Radix `<Select.Item>` value must never be empty string — use `"all"`, `"none"`, etc.

**UI constraints:** No emojis; Lucide icons only.

**Path aliases (CRM only):** `@/` → `src/`, `@assets/` → `attached_assets/`.

---

### Database Layer (`lib/db`)

**ORM:** Drizzle ORM with `drizzle-kit push` for schema migrations (no migration files — push directly).

**Client:** `src/index.ts` exports `db` (Drizzle instance) and `pool` (pg.Pool), plus all schema objects.

**Seeded local accounts:**
- `id=6` — Houston HVAC Co. (home_services)
- `id=7` — Luminary Med Spa (med_spa)

---

## Data Model

### Core Tables

**`users`** — Authentication identities
- `id`, `email`, `passwordHash`, `firstName`, `lastName`, `avatar`, `phone`
- `systemRole`: `superadmin | user`
- `status`: `active | inactive | suspended`
- `isTemporaryPassword`, `passwordResetToken`, `passwordResetExpiry`
- `lastLoginAt`, `lastLoginIp`

**`user_sessions`** — Refresh token store
- `userId` (FK → users), `refreshTokenHash` (SHA-256), `deviceLabel`, `ipAddress`, `userAgent`
- `isRevoked`, `expiresAt`, `lastUsedAt`

**`agencies`** — Multi-tenant root
- `id`, `name`, `slug` (unique), `ownerName`, `ownerEmail`
- `plan` (default "starter"), `status`, `logoUrl`, `brandColor`, `customDomain`

**`accounts`** — Client workspaces (belong to an agency)
- `id`, `agencyId` (FK, optional), `name`, `niche` (`home_services | med_spa`), `subNiche`
- `mrr`, `leadsThisMonth`, `aiHandledPercent`, `primaryColor`, `status`
- Business profile: `email`, `phone`, `website`, `description`, `address`, `city`, `state`, `zip`, `timezone`, `currency`, `language`
- Social handles: `facebook`, `instagram`, `twitter`, `linkedin`, `youtube`

**`contacts`** — Per-account leads/prospects
- `accountId` (FK), `firstName`, `lastName`, `email`, `phone`, `businessName`
- `score`: `cool | warm | hot`
- `tags` (text[]), `customFieldValues` (JSONB), `source`, `membershipStatus`, `notes`
- `lastContact`, `dateOfBirth`

**`pipelines`** — Per-account funnel definitions
- `accountId`, `name`, `isDefault`
- `stages`: JSONB array of `{ id, name, color, order }`

**`deals`** — Pipeline opportunities
- `accountId`, `pipelineId`, `contactId`, `title`, `stage`
- `status`: `open | won | lost`
- `value`, `source`, `assignedTo`, `lostReason`, `serviceType`
- `stageEnteredAt`, `closedAt`, `daysInStage`

**`flows`** — Automation workflows
- `accountId`, `name`, `description`, `isActive`, `category`, `nicheSpecific`
- `triggersThisMonth`, `lastWebhookPayload` (JSONB), `webhookHistory` (JSONB)

**`flow_steps`** — Steps within a flow
- `flowId`, `stepOrder`, `type`, `configJson` (JSON string with step parameters)

**`flow_contacts`** — Enrollment tracking
- `flowId`, `contactId`, `status` (pending), `enrolledAt`

**`flow_executions`** — Per-contact execution state
- `flowId`, `contactId`, `resumeStepIndex`, `resumeAt`, `status` (pending)
- `completedResults` (JSONB array of step outputs)

**`conversations`** — Unified inbox threads
- `accountId`, `contactId`, `contactName`, `contactEmail`, `contactPhone`
- `channel`: `sms | email | whatsapp | facebook | instagram`
- `status` (open), `isRead`, `isStarred`, `subject`, `tags` (text[]), `assignedTo`
- `lastMessageAt`, `lastMessagePreview`

**`conversation_messages`** — Messages within threads
- `conversationId`, `direction`: `outbound | inbound`
- `channel`, `content`, `subject`, `status`: `sent | pending | failed`
- `isInternal`, `senderName`, `metadata` (JSONB)

**`appointments`** — Calendar bookings
- `accountId`, `calendarId`, `contactId`, `serviceType`
- `date`, `time`, `startDatetime`, `endDatetime`, `duration` (minutes)
- `status`: `confirmed | pending | cancelled`
- `value`, `assignedTo`, `address`, `location`, `notes`, `cancelReason`

**`calendars`** — Calendar configurations
- Personal, round-robin team calendars with `teamMembers` (JSONB)

**`calendar_connections`** / **`calendar_external_events`** — Google Calendar / Outlook sync

**`reviews`** — Reputation management
- `accountId`, `contactName`, `rating`, `reviewText`, `source`
- `isAiResponded`, `aiResponse`, `date`, `serviceType`

**`pulse_events`** — AI agent activity log
- `accountId`, `accountName`, `niche`, `type`, `description`, `outcome`, `timestamp`

**`social_connections`** — OAuth-linked social accounts
- `accountId`, `platform`, `accountName`, `pageName`, `pageId`, `isConnected`, `connectedAt`

**`social_posts`** — Scheduled/published social content
- `accountId`, `content`, `platforms` (text[]), `mediaUrls` (text[])
- `scheduledAt`, `publishedAt`, `status`: `draft | scheduled | published`
- `postType`: `standard | recurring | evergreen | rss`
- `recurrence` (JSONB: frequency, days, time, timezone), `rssUrl`, `errorMessage`

**`integrations`** — Global integration credentials
- `provider`, `configJson` (credentials), `isActive`

**`account_integrations`** — Per-account provider credentials
- `accountId`, `provider`, `configJson`, `isActive`
- Unique on `(provider, accountId)`

**`email_templates`** — Drag-and-drop email builder output
- `accountId`, `name`, `subject`, `previewText`
- `content` (JSONB: `{ bgColor, contentWidth, sections[] }`)
- `status` (draft)

**`forms`** — Form builder schemas
- `accountId`, `name`, `description`, `submissions` (count)
- `fields` (JSONB array), `style` (JSONB), `settings` (JSONB), `status` (draft)

**`hashtag_groups`** — Social planner tag collections
- `accountId`, `name`, `hashtags` (text[], max 30)

**`agency_members`** — Agency RBAC membership
- `agencyId`, `userId`, `role`: `owner | admin | manager | viewer`
- `permissions` (JSONB: explicit per-permission overrides), `invitedByUserId`, `inviteEmail`
- `isAccepted`, `acceptedAt`

**`account_members`** — Account RBAC membership
- `accountId`, `userId`, `role`: `admin | manager | agent | viewer`
- `permissions` (JSONB), `visiblePipelineIds` (JSONB), `visibleContactTags` (JSONB)
- `invitedByUserId`, `inviteEmail`, `isAccepted`, `acceptedAt`

**`audit_logs`** — Compliance trail
- `userId`, `agencyId`, `accountId`, `action` (e.g. "contact.create")
- `entityType`, `entityId`, `before` (JSONB snapshot), `after` (JSONB snapshot)
- `ipAddress`, `userAgent`, `description`, `createdAt`

**`products`** — Platform product catalog (superadmin-managed)
- `id`, `slug` (unique URL-safe key, e.g. `"crm"`, `"pos"`), `name`, `description`
- `icon` (Lucide icon name), `color` (hex accent for product tile)
- `modules`: JSONB `string[]` — ordered list of module slugs belonging to this product (e.g. `["contacts", "pipeline", "inbox"]`). **Not a DB table — just metadata labels.**
- `isActive` (false = cannot be assigned), `sortOrder`, `createdAt`, `updatedAt`

**`agency_products`** — Which agencies have access to which products
- `agencyId` (FK → agencies, cascade delete), `productId` (FK → products, cascade delete)
- `isEnabled` — can toggle off without removing the assignment
- Unique on `(agencyId, productId)`

### POS Tables

**`pos_catalog_items`** — Agency-managed catalog of sellable items
- `id`, `agencyId` (FK), `name`, `sku` (unique per agency), `category`
- `priceCents` (integer, stored in cents), `costCents`, `quantity`, `lowStockThreshold`
- `expiryDate`, `description`, `imageUrl`, `isActive`
- `deletedAt` — soft-delete for historical order integrity

**`pos_orders`** — Root aggregate for POS sales transactions
- `id`, `agencyId`, `sessionId` (FK → pos_register_sessions), `contactId` (optional FK → contacts)
- `status`: `draft | pending_payment | paid | void | refunded`
- `subtotalCents`, `discountCents`, `taxCents`, `totalCents`
- `notes`, `createdAt`, `updatedAt`, `deletedAt`

**`pos_order_items`** — Line items within orders (snapshot pattern)
- `id`, `orderId` (FK), `catalogItemId` (FK), `quantity`
- `unitPriceCents`, `discountCents`, `totalCents`
- `snapshotName`, `snapshotSku` — frozen at order creation for historical integrity

**`pos_register_sessions`** — Cashier shift management
- `id`, `agencyId`, `userId` (FK), `status`: `open | closed`
- `openingBalanceCents`, `closingBalanceCents`
- `totalSalesCents`, `totalOrderCount`, `openedAt`, `closedAt`

**`pos_payments`** — Payment records against orders
- `id`, `orderId` (FK), `amountCents`, `method`: `cash | card | bank_transfer | mixed`
- `status`: `pending | completed | failed | refunded`
- `reference`, `createdAt`

**Additional tables:** `smart_lists`, `memberships`, `agency_contacts`, `agency_flows`, `messages`

---

## Authentication & Authorization

### JWT Token Architecture

| Token | Lifetime | Storage | Purpose |
|---|---|---|---|
| Access token | 15 minutes | Memory / Authorization header | API authentication |
| Refresh token | 30 days | DB (`user_sessions.refreshTokenHash`) | Token rotation |

- Access tokens: HS256 JWT with payload `{ sub, email, role, iat, exp }`
- Refresh tokens: opaque 32-byte random hex, SHA-256 hashed before storage
- `AUTH_BYPASS=true` disables all auth checks (dev-only escape hatch)

### RBAC Model

**Two membership scopes:**

*Agency roles* (grants cumulative permissions):
```
owner   → all permissions
admin   → all except system-level
manager → contacts rw, pipeline rw, flows rw, inbox rw, calendar rw, reports r, members r
viewer  → read-only across contacts, pipeline, flows, inbox, calendar, reports, reviews, forms
```

*Account roles:*
```
admin   → full access + delete + integrations + billing + audit logs
manager → all except delete, members:write
agent   → contacts rw, pipeline rw, inbox rw, calendar rw, reviews r
viewer  → read-only across contacts, pipeline, flows, inbox, calendar, reports, reviews, forms
```

**Permission resolution:**
1. Role grants baseline permissions (`AGENCY_ROLE_GRANTS` / `ACCOUNT_ROLE_GRANTS`)
2. Per-member JSONB `permissions` field overrides individual permissions (`true` / `false`)
3. Optional visibility scoping: `visiblePipelineIds`, `visibleContactTags`

**Middleware chain per protected request:**
```
authMiddleware       → validate Bearer JWT, load user record, attach req.user
requireAuth          → reject if unauthenticated
requireAccountAccess → verify accepted membership in account or its agency
requireAgencyAccess  → verify accepted membership in agency
requirePermission    → fine-grained RBAC check with scope (account | agency | global)
auditMiddleware      → capture before/after snapshots for mutations
```

**Superadmin** (`systemRole = "superadmin"`) bypasses all membership checks.

### Auth Endpoints

```
POST /api/auth/register          Create user
POST /api/auth/login             Credentials → access + refresh tokens
POST /api/auth/logout            Revoke session
POST /api/auth/refresh           Exchange refresh token → new access token
GET  /api/auth/me                Current user profile + memberships
POST /api/auth/change-password   Authenticated password change
POST /api/auth/forgot-password   Send reset email
POST /api/auth/reset-password    Confirm token + set new password

# Member management (scoped to agency or account)
GET/POST             /api/agency/:id/members
GET/PATCH/DELETE     /api/agency/:id/members/:memberId
GET/POST             /api/accounts/:id/members
GET/PATCH/DELETE     /api/accounts/:id/members/:memberId

# Audit
GET /api/audit-logs              Query audit log (filterable by entity, action, date)
```

---

## Key Features

### Products System

- **Products** are top-level launchable apps defined in the `products` DB table. Superadmins create and manage them via `/admin/products`.
- **Modules** are string labels on a product row (`modules: string[]` JSONB). They are UI metadata only — no independent DB table, routing, or permissions.
- **Access control** is agency-scoped via `agency_products`. A product is available to a user if any of their accepted agency memberships has that product enabled. Superadmins see all active products unconditionally.
- **Admin UI** (`/admin/products`) has two tabs:
  - *Catalog* — full CRUD: create/edit/delete products, toggle active status
  - *Agency Access* — per-agency assignment matrix with enable/disable toggle and remove action
- **API endpoints** (all require auth; admin endpoints require `superadmin`):
  - `GET /api/products` — returns products available to the calling user
  - `GET/POST /api/admin/products` — catalog management
  - `PATCH/DELETE /api/admin/products/:id` — edit/delete a product
  - `GET /api/admin/agencies/:agencyId/products` — list all products with assignment status
  - `PUT /api/admin/agencies/:agencyId/products/:productId` — upsert assignment (`{ isEnabled }`)
  - `DELETE /api/admin/agencies/:agencyId/products/:productId` — remove assignment
- **Frontend types** — `Product` and `ProductWithAssignment` live in `src/products/productRegistry.ts` (type definitions only — no hardcoded data).

### POS Module (Point of Sale)

- **Scope:** Agency-level product; accessed via `/products/pos` with dedicated `PosLayout`
- **Catalog management:** CRUD for sellable items with SKU, pricing (in cents), categories, stock tracking
- **Order lifecycle:** `draft → pending_payment → paid → refunded/void`
  - Snapshot pattern: order items freeze catalog data at creation time for receipt integrity
  - Supports item-level and order-level discounts
- **Payments:** Decoupled from orders for split/partial payment support; methods: cash, card, bank_transfer, mixed
- **Register sessions:** Cashier shift tracking with opening/closing balances and denormalized sale totals
- **Inventory alerts:** Low-stock threshold warnings and expiry date tracking
- **CRM integration:** Orders can be linked to CRM contacts via customer search endpoint
- **Monetary values:** All prices stored as integers in cents to avoid float precision issues
- **Soft-delete:** Orders and catalog items use `deletedAt` for audit trail preservation

**POS API endpoints** (all under `/api/pos/`, require POS access):
```
GET/POST        /api/pos/catalog                 Catalog item CRUD
POST            /api/pos/orders                  Create draft order
GET             /api/pos/orders/:id              Fetch order with items + payments
GET             /api/pos/orders                  List orders (filter by status, contactId)
PATCH           /api/pos/orders/:id              Update draft order
POST            /api/pos/orders/:id/checkout     Process payment → paid
POST            /api/pos/orders/:id/refund       Refund paid order
POST            /api/pos/orders/:id/void         Void draft/pending order
GET/POST        /api/pos/sessions                Register session CRUD
POST            /api/pos/sessions/:id/close      Close session with summary
GET             /api/pos/customers/search        Search CRM contacts for order linking
```

**POS service layer** (`artifacts/api-server/src/services/pos/`):
- `POSOrderService` — order lifecycle, discount/tax calculations, state transitions
- `RegisterSessionService` — session open/close, summary computation
- `PaymentService` — payment processing and recording

### Flow Automation Engine

- **Triggers:** Webhook (external events), scheduled enrollment, manual enrollment
- **Step types:** SMS (Twilio), Email (Mailgun), Facebook Messenger, Instagram DM, Delay, Conditional
- **Execution:** `flowExecutor.ts` polls `flow_executions` every 10 seconds via `setInterval`
  - Picks up rows with `status = 'pending'` and `resumeAt <= now()`
  - Runs steps sequentially; writes results back to `completedResults` JSONB
  - Failed step delivery is logged; executor continues
- **Auto-logging:** Flow SMS/email actions auto-create `conversation_messages` tagged "⚡ Auto"
- **Webhook flows:** `flows.lastWebhookPayload` + `webhookHistory` track incoming payloads

### Unified Inbox

- **Channels:** SMS, Email, WhatsApp, Facebook Messenger, Instagram DM, Internal notes
- **Threading model:** One `conversation` per contact/channel; messages stored in `conversation_messages`
- **Real delivery:** Routes calls through Twilio (SMS), Mailgun (Email), Facebook/Instagram APIs
- **Bulk actions:** Mark read/unread, star, close, delete
- **Integration:** Flow engine auto-logs to conversations; manual sends from inbox UI

### Calendar System

- **Types:** Personal (single owner), Round-robin (auto-distribute among team members in `teamMembers` JSONB)
- **External sync:** Google Calendar / Outlook via `calendar_connections`
- **Views:** Month, week, day
- **Appointments:** Service type, value, duration, notes, assignee, location

### Social Planner

- **Platforms:** Facebook, Instagram, LinkedIn, Twitter, TikTok
- **Post types:**
  - `standard` — one-time scheduled post
  - `recurring` — repeating schedule (daily/weekly/monthly/yearly) stored in `recurrence` JSONB
  - `evergreen` — queue-based rotating content
  - `rss` — auto-publish from RSS feed URL
- **Media:** Upload via `POST /api/media` (multer) → `/uploads` directory served statically
- **Hashtag groups:** Named collections (max 30 tags) reusable across posts
- **Platform customization:** Per-platform content variants; character limit enforcement

### Niche System

`accounts.niche` (`home_services` | `med_spa`) gates:
- **Sidebar navigation:** Different modules shown per niche
- **Niche API endpoints** (`routes/niche.ts`):
  - `GET /api/accounts/:id/seasonal-forecast` — Home Services only
  - `GET /api/accounts/:id/memberships` — Med Spa only
- **Feature flags** in account dashboard components

### Reporting & Analytics

- **Agency level:** Total MRR, leads this month, AI-handled %, niche breakdown
- **Account level:** Revenue, conversion rate, deal stage distribution, review ratings, pulse activity
- **Pulse events:** Real-time AI agent log (type, description, outcome) viewable per account

---

## External Integrations

| Integration | Table | Credentials |
|---|---|---|
| **Twilio** (SMS) | `account_integrations` | `accountSid`, `authToken`, `phoneNumber` |
| **Mailgun** (Email) | `account_integrations` | `apiKey`, `domain`, `fromEmail` |
| **Facebook Messenger** | `account_integrations` | `pageAccessToken`, `pageId` |
| **Instagram DM** | `account_integrations` | `accessToken`, `igUserId` |
| **Google Calendar** | `calendar_connections` | OAuth tokens |
| **Outlook** | `calendar_connections` | OAuth tokens |
| **Facebook OAuth** | env vars | `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` |
| **Google OAuth** | env vars | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| **Microsoft OAuth** | env vars | `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` |
| **LinkedIn OAuth** | env vars | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` |

Credentials are stored in `integrations` (global) or `account_integrations` (per-account). The API reads them at send-time — no caching layer.

---

## Data Flow

### New Contact → Automation Flow

```
User fills public form (GET /forms/:formId → POST /api/forms/:formId/submit)
  → contact created / matched in contacts table
  → flow trigger evaluated (triggerFlows.ts)
    → flow_contacts row inserted (status=pending)
    → flow_executions row inserted (resumeAt = now() or delay)
      → flowExecutor polls every 10s
        → step 1 (SMS via Twilio) → conversation_messages row (direction=outbound)
        → step 2 (delay) → resumeAt set to future
        → step 3 resumed on next poll → Email via Mailgun → conversation_messages row
```

### Agency → Account → Contact Hierarchy

```
agencies
  └─ accounts (agencyId FK, niche)
       └─ contacts (accountId FK)
            ├─ deals (accountId, contactId)
            ├─ conversations (accountId, contactId)
            │    └─ conversation_messages
            └─ flow_executions (flowId, contactId)
```

### Auth Flow

```
POST /auth/login
  → verify passwordHash (bcrypt)
  → sign accessToken (15min JWT)
  → generate refreshToken (random hex)
  → hash refreshToken → store in user_sessions
  → return { accessToken, refreshToken }

GET /api/... (authenticated)
  → Authorization: Bearer <accessToken>
  → authMiddleware decodes JWT, attaches req.user
  → requireAccountAccess checks agency_members / account_members
  → requirePermission resolves role grants + JSONB overrides
  → handler executes
  → auditMiddleware writes audit_logs on mutations (POST/PATCH/DELETE)
```

---

## Development Conventions

### Adding a New Page

1. Create page component in `pages/{admin|agency|account}/`
2. Import and add `<Route>` to `App.tsx`
3. Wrap in appropriate layout + provider + route guard inline in route callback
4. Apply the correct route guard: `RequireAdminRole` (admin), `RequireAgencyAccess` (agency), `RequireAccountAccess` (account), `RequireSuperAdmin` (platform-only)
5. Use local `apiFetch<T>()` helper for data fetching (not codegen hooks)

### Adding a New Product

1. Create a product row via the Admin Portal (`/admin/products`) — set slug, name, modules, icon, color
2. Create a router component in `pages/products/` (e.g. `MyProductRouter.tsx`) — no layout wrapper, renders its own header with back-link to `/products`
3. Add `<Route path="/products/:slug">` in `App.tsx` pointing to the new router
4. Assign the product to agencies via the Agency Access tab in `/admin/products`

### Adding a New API Endpoint

1. Add route handler to the appropriate router file in `artifacts/api-server/src/routes/`
2. Apply `authMiddleware`, `requireAuth`, and `requirePermission` as needed
3. Validate request body using `@workspace/api-zod` validators (`.safeParse()`)
4. Return `{ error: string }` on errors; never `{ message: string }`
5. Type handler as `async (req, res): Promise<void>`
6. Update `lib/api-spec/openapi.yaml`, then run `pnpm --filter @workspace/api-spec run codegen`

### Schema Changes

1. Edit or create a file in `lib/db/src/schema/`
2. Re-export from `lib/db/src/schema/index.ts`
3. Run `pnpm run db:push` — never run drizzle-kit against production directly

### Key Constraints

- **No `zod` direct import in `api-server`** — import from `@workspace/api-zod` only
- **No mock data** — all data from PostgreSQL; no hardcoded counts or placeholders
- **No emojis in UI** — Lucide icons only
- **`<Select.Item>` value** — never an empty string; use `"all"`, `"none"`, etc.
- **Full-bleed account pages** (Inbox, Calendar) — pass `fullBleed` prop to `<AccountLayout>`, not negative margins
- **AUTH_BYPASS=true** — development only; never deploy with this set

---

## Infrastructure & Deployment

### Docker Compose (local dev)
- PostgreSQL 16-alpine on port 5432
- Credentials: `agentiq / agentiq`, database `agentiq`
- Persistent volume: `agentiq_pg`

### Dockerfile (production)
- **Builder stage:** Node 20-slim, installs pnpm, compiles `@workspace/api-server` via esbuild → `dist/index.mjs`
- **Deploy stage:** `pnpm deploy --prod` creates self-contained bundle (no workspace source)
- **Runner stage:** Node 20-slim, working dir `/app/artifacts/api-server`, exposes port 8080

### Environment Variables

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `DATABASE_URL` | Yes | — | PostgreSQL connection string |
| `API_PORT` | No | 8080 | API server port |
| `CRM_PORT` | No | 5173 | CRM dev server port |
| `ACCESS_TOKEN_SECRET` | Yes (prod) | dev default | JWT signing key |
| `REFRESH_TOKEN_SECRET` | Yes (prod) | dev default | Refresh token signing key |
| `AUTH_BYPASS` | No | false | Skip all auth checks (dev only) |
| `NODE_ENV` | No | development | Enables production optimizations |
| `LOG_LEVEL` | No | info | Pino log level |
| `CORS_ORIGINS` | No | — | Comma-separated allowed origins |
| `API_SERVER_ORIGIN` | No | http://127.0.0.1:8080 | CRM dev proxy target |
| `FACEBOOK_APP_ID/SECRET` | No | — | Facebook OAuth |
| `GOOGLE_CLIENT_ID/SECRET` | No | — | Google OAuth |
| `MICROSOFT_CLIENT_ID/SECRET` | No | — | Microsoft OAuth |
| `LINKEDIN_CLIENT_ID/SECRET` | No | — | LinkedIn OAuth |

---

## Development Commands

```bash
# One-time setup
cp .env.example .env
pnpm install
pnpm run docker:up
pnpm run db:push

# Daily dev (three terminals)
pnpm run dev:api        # Express API on :8080
pnpm run dev:crm        # React/Vite CRM on :5173 (proxies /api → :8080)
pnpm run dev:mockup     # Mockup sandbox on :5174

# Code quality
pnpm run typecheck      # TypeScript check all packages
pnpm run build          # typecheck + production build

# Database
pnpm run docker:up      # Start PostgreSQL
pnpm run docker:down    # Stop PostgreSQL
pnpm run db:push        # Apply schema changes (uses DATABASE_URL)

# Auth seeding
pnpm run seed:auth      # Seed initial auth data

# API codegen (after editing openapi.yaml)
pnpm --filter @workspace/api-spec run codegen
```
