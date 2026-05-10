# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Development (run each in its own terminal from repo root)
pnpm run dev:api        # Express API on port 8080 (loads root .env)
pnpm run dev:crm        # React/Vite CRM on port 5173 (proxies /api → 8080)
pnpm run dev:mockup     # Mockup Vite app on port 5174

# Database
pnpm run docker:up      # Start PostgreSQL 16 in Docker
pnpm run docker:down    # Stop Docker PostgreSQL
pnpm run db:push        # Apply schema changes (drizzle-kit push, uses DATABASE_URL from root .env)

# Code quality
pnpm run typecheck      # TypeCheck all packages
pnpm run build          # typecheck + build all packages

# API code generation (after editing openapi.yaml)
pnpm --filter @workspace/api-spec run codegen
```

No test framework is configured.

## Monorepo Structure

pnpm workspaces with six packages:

| Package | Path | Role |
|---|---|---|
| `@workspace/api-server` | `artifacts/api-server` | Express 5 backend |
| `@workspace/agentiq-crm` | `artifacts/agentiq-crm` | React 19 + Vite frontend |
| `@workspace/db` | `lib/db` | Drizzle ORM schema + PostgreSQL client |
| `@workspace/api-zod` | `lib/api-zod` | Zod validation schemas shared by API + frontend |
| `@workspace/api-client-react` | `lib/api-client-react` | Orval-codegen'd TanStack Query hooks |
| `@workspace/api-spec` | `lib/api-spec` | OpenAPI spec + Orval config |

## Architecture

**3-tier product:**
1. **Agency Dashboard** (`/agency/:agencyId/*`) — dark mission control for managing client accounts; root `/` redirects to `/admin/agencies`
2. **Account Pages** (`/accounts/:id/*`) — per-client CRM modules (niche-specific: Home Services, Med Spa)
3. **Admin Portal** (`/admin/*`)

**Request flow:**
```
Browser → Vite dev proxy (/api, /uploads → port 8080) → Express 5
                                                                  ↓
                                                        Drizzle ORM → PostgreSQL 16
```

**Frontend routing:** Wouter (not React Router). Three layouts: `AgencyLayout`, `AccountLayout`, `AdminLayout`. Pages live in `pages/{agency,account,admin}/`. Agency routes wrap with `<AgencyProvider agencyId={id}>` which provides agency context fetched from `/admin/agencies/:id`. Builder pages (`AccountFlowBuilder`, `EmailBuilder`, `FormBuilder`) render without any layout wrapper (no sidebar/nav).

**Adding a new page:** Add the import and `<Route>` to `App.tsx`, create the page in `pages/{agency|account|admin}/`, and wrap it in the appropriate layout + provider inline in the route callback.

**Data fetching:** Page components define a local `apiFetch<T>(path, options?)` helper inline and call it directly. Codegen hooks from `@workspace/api-client-react` are legacy — prefer inline `apiFetch`.

**API structure:** `artifacts/api-server/src/routes/index.ts` mounts 20+ Express routers under `/api`. Each router file exports a single `express.Router`. No authentication middleware exists — the API is trusted-environment only (no session, token, or user identity checks).

**API error format:** All error responses use `{ error: string }` (not `{ message: string }`).

**Flow execution:** `artifacts/api-server/src/lib/flowExecutor.ts` polls `flow_executions` every 10s via `setInterval` at startup. Flows are triggered via `lib/triggerFlows.ts`. Executor runs steps sequentially (SMS/Email/Facebook/Instagram), auto-logging to `conversations` with an "⚡ Auto" tag.

**Niche system:** `accounts.niche` (`"home_services"` | `"med_spa"`) gates features in the account dashboard and sidebar. Niche-specific API endpoints live in `routes/niche.ts`: `seasonal-forecast` (Home Services) and `memberships` (Med Spa).

**TypeScript aliases (CRM only):** `@/` → `src/`, `@assets/` → `attached_assets/`.

## Key Constraints

- **No `zod` direct import in `api-server`** — use `@workspace/api-zod` types/validators (`.safeParse()` is fine via that package); don't `import { z } from "zod"`.
- **All Express route handlers typed as `Promise<void>`** (Express 5 requirement).
- **No mock data** — all data from PostgreSQL; no hardcoded badge counts.
- **No emojis in UI** — Lucide icons only.
- **Radix `<Select.Item>` value must never be empty string** — use `"all"`, `"none"`, etc.
- **Full-bleed account pages** (Inbox, Calendar) pass `fullBleed` prop to `<AccountLayout>` rather than using negative margins.
- **Schema changes** — use `pnpm run db:push` locally; never run ad-hoc drizzle-kit against production.
- **Optimize during development** — apply performance best practices (code splitting, lazy loading, efficient queries) as features are built, not deferred.
- **Security first** — always prioritize secure coding (input validation, parameterized queries, XSS/CSRF prevention, proper auth checks, no secrets in client bundles). Treat every feature as production-facing from day one.

## Database

Schema files live in `lib/db/src/schema/` (one file per table), re-exported from `lib/db/src/index.ts`.

Key tables: `accounts`, `contacts`, `smart_lists`, `pipelines`, `deals`, `flows`, `flow_steps`, `flow_contacts`, `flow_executions`, `integrations`, `account_integrations`, `calendars`, `appointments`, `conversations`, `conversation_messages`, `social_connections`, `social_posts`, `hashtag_groups`, `forms`, `reviews`, `pulse_events`, `memberships`.

JSONB columns are used for complex nested data: `pipelines.stages`, `flows.config`, `social_posts.recurrence`, `calendars.teamMembers`, `forms.fields/style/settings`.

**Seeded accounts for local dev:**
- `id=6` — Houston HVAC Co. (Home Services niche)
- `id=7` — Luminary Med Spa (Med Spa niche)

## Agent Skills

Specialist agent skills live in `.claude/skills/`. Use these when spawning focused agents:

| Skill | File | Use For |
|---|---|---|
| Full-Stack Agent | `fullstack-agent.md` | Cross-cutting features spanning 2+ layers (DB → API → Frontend) |
| Backend Agent | `backend-agent.md` | Express routes, middleware, Drizzle queries |
| Frontend Agent | `frontend-agent.md` | React pages, layouts, components, routing |
| Database Agent | `database-agent.md` | Schema design, migrations, indexes |
| API Contract Agent | `api-agent.md` | OpenAPI spec, Zod validators, codegen |
| Security Agent | `security-agent.md` | Auth, RBAC, audit logging, vulnerability prevention |
| Restructure Agent | `restructure-agent.md` | Agency-Umbrella migration (Products → Agency → Account restructure) |

**When to use Full-Stack vs scoped agents:** If a task touches only one layer (e.g., "add a DB column", "fix a button"), use the scoped agent. If it spans layers (e.g., "add invoicing feature"), use the Full-Stack Agent.

## Real Integrations

Credentials are stored in `integrations` / `account_integrations` tables and used for real delivery:
- **Twilio** — SMS (`accountSid`, `authToken`, `phoneNumber`)
- **Mailgun** — Email (`apiKey`, `domain`, `fromEmail`)
- **Facebook Messenger** — FB DM (`pageAccessToken`, `pageId`)
- **Instagram Direct** — Instagram DM (`accessToken`, `igUserId`)
