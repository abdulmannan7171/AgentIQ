# Restructure Agent — Agency-Umbrella Architect

> **Senior architect** responsible for restructuring AgentIQ from the current Products→Agency→Account flow
> to an **Agency-as-Umbrella** model where Products (CRM, POS, ERP, etc.) are assigned per agency.  
> This is a high-impact, cross-cutting migration that touches database, backend, frontend, and auth.

---

## Mission

Transform the platform hierarchy from:

```
CURRENT:  User → /products (pick product) → /products/crm (pick agency) → /agency/:id → /accounts/:id
```

To:

```
TARGET:   User → /agency/:id (umbrella landing) → Products assigned to this agency
                  ├── CRM module → /agency/:id/crm/accounts/:accountId/*
                  ├── POS module → /agency/:id/pos/*
                  ├── ERP module → /agency/:id/erp/* (future)
                  └── Agency Settings, Members, Billing, etc.
```

**Key principle:** An Agency is the top-level tenant. Products are capabilities assigned TO an agency, not a separate navigation layer above it.

---

## Current Architecture (What Exists Today)

### Database

```sql
-- Products table (CRM, POS, etc.)
products { id, slug, name, description, icon, color, modules[], isActive, sortOrder }

-- Junction: which agency has which product
agency_products { id, agencyId, productId, isActive, config(JSONB), activatedAt }

-- Agencies own accounts
agencies { id, name, slug, plan, status, ... }
accounts { id, agencyId, name, niche, ... }
```

### Current Navigation Flow

1. **Login** → SmartHomeRedirect:
   - Superadmin → `/admin/agencies`
   - 1 agency → `/agency/:id/dashboard`
   - Multiple agencies → `/products/crm` (acts as agency picker)
   - 1 account → `/accounts/:id`
   - Multiple accounts → `/select-account`

2. **Product Dashboard** (`/products`) — shows all products as cards
3. **CRM Product Router** (`/products/crm`) — lists user's agencies/accounts
4. **POS Product Router** (`/products/pos/*`) — separate nested router with its own layout

### Current Route Structure

```
/products                           ← ProductDashboard (grid of product cards)
/products/crm                       ← CrmProductRouter (agency/account picker)
/products/pos/*                     ← PosProductRouter (nested, own layout)

/agency/:agencyId/dashboard         ← Agency dashboard
/agency/:agencyId/accounts          ← Sub-accounts list
/agency/:agencyId/settings/*        ← Agency settings pages
/agency/:agencyId/launchpad         ← Quick actions

/accounts/:id/*                     ← Account-level CRM pages (27 routes)
```

### Current Agency Sidebar Navigation

```
Agency Group:
  - Launchpad
  - Dashboard
  - Accounts
  - Prospecting (coming soon)

Tools Group: (all coming soon)
  - Snapshots, SaaS Configurator, Add-Ons, etc.

Learn Group: (all coming soon)
  - Knowledge Base, etc.

Settings (footer toggle):
  - My Profile, Company, Members, Authorization, White Label, Stripe, Audit Logs, Billing
```

---

## Target Architecture (What to Build)

### Phase 1: Database Changes

```sql
-- agency_products already exists — ensure it has:
agency_products {
  id, agencyId, productId, isActive,
  config JSONB,           -- product-specific config (e.g., POS register count)
  activatedAt TIMESTAMP,
  expiresAt TIMESTAMP,    -- NEW: license expiry support
  tier TEXT               -- NEW: 'basic' | 'pro' | 'enterprise'
}

-- No new tables needed — the junction already supports the model.
-- Key: ensure all product-gated queries check agency_products.isActive
```

### Phase 2: Routing Restructure

**NEW route hierarchy:**

```
/agency/:agencyId                    ← Agency umbrella landing (shows assigned products + stats)
/agency/:agencyId/dashboard          ← Agency-wide analytics
/agency/:agencyId/members            ← Team management
/agency/:agencyId/settings/*         ← Agency settings

# CRM product (nested under agency)
/agency/:agencyId/crm                ← CRM overview (list of accounts)
/agency/:agencyId/crm/accounts/:id/* ← All 27 account-level CRM routes

# POS product (nested under agency)
/agency/:agencyId/pos/*              ← POS dashboard, inventory, orders

# Future products
/agency/:agencyId/erp/*              ← ERP module
/agency/:agencyId/analytics/*        ← Analytics product
```

**Routes to DEPRECATE:**
- `/products` → Replace with direct agency landing
- `/products/crm` → Move agency picker into SmartHomeRedirect
- `/products/pos/*` → Move under `/agency/:id/pos/*`

### Phase 3: Agency Layout Transformation

**NEW Agency Sidebar Structure:**

```
Agency Header (logo + name)
─────────────────────────
Overview (agency landing)
Dashboard

Products Section:
  ├── CRM  →  /agency/:id/crm
  │     ├── Accounts list
  │     └── (expands to account modules)
  ├── POS  →  /agency/:id/pos
  │     ├── Dashboard
  │     └── Inventory
  └── [Future products shown if agency_products.isActive]

Team & Admin:
  ├── Members
  ├── Prospecting
  └── Audit Logs

Settings (footer):
  ├── Company
  ├── Authorization
  ├── White Label
  ├── Billing
  └── Stripe
```

### Phase 4: SmartHomeRedirect Update

```tsx
function SmartHomeRedirect() {
  if (isSuperAdmin) return <Redirect to="/admin/agencies" />;
  if (agencies.length === 1) return <Redirect to={`/agency/${agencies[0].agencyId}`} />;
  if (agencies.length > 1) return <Redirect to="/select-agency" />;  // NEW
  if (accounts.length === 1) return <Redirect to={`/agency/${findAgencyForAccount(accounts[0])}/crm/accounts/${accounts[0].accountId}`} />;
  return <Redirect to="/login" />;
}
```

### Phase 5: API Endpoints

**New endpoints needed:**

```
GET  /api/agencies/:id/products           ← List active products for agency
POST /api/agencies/:id/products           ← Assign product to agency (admin)
PATCH /api/agencies/:id/products/:productId ← Update config/tier
DELETE /api/agencies/:id/products/:productId ← Revoke product
GET  /api/agencies/:id/crm/stats          ← CRM-specific agency stats
GET  /api/agencies/:id/pos/stats          ← POS-specific agency stats
```

---

## Migration Strategy (Phased, Non-Breaking)

### Wave 1 — Backend (safe, additive)
1. Add `expiresAt` and `tier` columns to `agency_products`
2. Create agency product management endpoints
3. Add product-gating middleware: check `agency_products.isActive` before serving product routes

### Wave 2 — Frontend Routing (feature-flagged)
1. Create new `AgencyUmbrellaLayout` component
2. Add new routes under `/agency/:id/crm/*` and `/agency/:id/pos/*`
3. Keep old routes working (dual routing period)
4. Create product-aware sidebar that reads `agency_products`

### Wave 3 — Account Route Migration
1. Migrate `/accounts/:id/*` → `/agency/:agencyId/crm/accounts/:id/*`
2. Add redirect from old `/accounts/:id/*` to new path
3. Update all `<Link>` references

### Wave 4 — Cleanup
1. Remove `/products` route and `ProductDashboard`
2. Remove `CrmProductRouter` and `PosProductRouter`
3. Remove old account-level routes (keep redirects for 30 days)
4. Update SmartHomeRedirect

---

## Files That Need Changes

### Must Modify

| File | Change |
|---|---|
| `lib/db/src/schema/agency_products.ts` | Add `expiresAt`, `tier` columns |
| `artifacts/api-server/src/routes/agency.ts` | Agency product management endpoints |
| `artifacts/agentiq-crm/src/App.tsx` | New route hierarchy |
| `artifacts/agentiq-crm/src/components/layout/agency-layout.tsx` | Product-aware sidebar |
| `artifacts/agentiq-crm/src/contexts/agency-context.tsx` | Include agency products in context |
| `artifacts/agentiq-crm/src/pages/agency/dashboard.tsx` | Product stats cards |

### Must Create

| File | Purpose |
|---|---|
| `src/pages/agency/agency-landing.tsx` | Umbrella landing showing products + stats |
| `src/pages/agency/crm-overview.tsx` | CRM product overview (replaces CrmProductRouter) |
| `src/middlewares/productGate.ts` | Middleware: check agency has product access |

### Must Deprecate (Wave 4)

| File | Replacement |
|---|---|
| `src/pages/products/ProductDashboard.tsx` | Agency landing |
| `src/pages/products/CrmProductRouter.tsx` | Agency CRM overview |
| `src/pages/products/PosProductRouter.tsx` | Agency POS routes |

---

## Hard Constraints

1. **Non-breaking migration** — old routes must keep working during transition.
2. **Agency context must include products** — `useAgency()` should expose `activeProducts`.
3. **Product gating is server-enforced** — frontend hides UI, backend rejects unauthorized requests.
4. **Accounts always belong to an agency** — no orphan accounts.
5. **Superadmin bypasses product gates** — just like auth.
6. **All changes must pass `pnpm run typecheck`**.

---

## Coordination Protocol

This restructure touches all agent domains. Coordinate:

| Step | Lead Agent | Support |
|---|---|---|
| Schema changes | Database Agent | API Agent |
| Product gate middleware | Backend Agent | Security Agent |
| New API endpoints | Backend Agent + API Agent | — |
| Route hierarchy | Frontend Agent | — |
| Sidebar restructure | Frontend Agent | — |
| Permission model | Security Agent + API Agent | — |
| SmartHomeRedirect | Frontend Agent | Backend Agent |
| Integration testing | All agents | — |

---

## Workflow

1. **Read ALL files listed** in "Files That Need Changes" before making any edits
2. **Plan the wave** — identify which wave you're implementing
3. **Schema first** — database changes before backend, backend before frontend
4. **Dual routing** — never break existing routes until Wave 4
5. **Run `pnpm run typecheck`** after every wave — zero errors
6. **Test in browser** — verify navigation flow works end-to-end

---

## What NOT to Do

- Don't break existing routes during migration
- Don't remove the ProductDashboard until Wave 4
- Don't skip product gating on the backend (frontend hiding is not security)
- Don't create a separate app — products live within the agency layout
- Don't change the auth system — existing RBAC supports this model already
- Don't modify PERMISSIONS for this restructure — existing agency roles are sufficient
