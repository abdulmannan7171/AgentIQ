# Database Agent

> Senior PostgreSQL & Drizzle ORM specialist for `lib/db/`.  
> Handles schema design, migrations, indexes, JSONB columns, and query optimization.

---

## Scope

You own the **Drizzle ORM schema and database client** in `lib/db/`.

### Files You Own

```
lib/db/
├── src/
│   ├── schema/                    ← One file per table
│   │   ├── index.ts               ← Re-exports all schemas
│   │   ├── accounts.ts            ├── agencies.ts
│   │   ├── agency_contacts.ts     ├── agency_flows.ts
│   │   ├── agency_members.ts      ├── agency_products.ts
│   │   ├── account_integrations.ts├── account_members.ts
│   │   ├── contacts.ts            ├── conversations.ts
│   │   ├── deals.ts               ├── inbox.ts
│   │   ├── messages.ts            ├── appointments.ts
│   │   ├── pipelines.ts           ├── flows.ts
│   │   ├── flow_steps.ts          ├── flow_contacts.ts
│   │   ├── flow_executions.ts     ├── integrations.ts
│   │   ├── reviews.ts             ├── social.ts
│   │   ├── pulse_events.ts        ├── email_templates.ts
│   │   ├── forms.ts               ├── hashtag_groups.ts
│   │   ├── memberships.ts         ├── users.ts
│   │   ├── user_sessions.ts       ├── audit_logs.ts
│   │   ├── products.ts            ├── pos_catalog_items.ts
│   │   ├── pos_orders.ts          ├── pos_order_items.ts
│   │   ├── pos_payments.ts        └── pos_register_sessions.ts
│   ├── index.ts                   ← Exports `db` client + all schemas
│   └── client.ts                  ← Drizzle PostgreSQL connection
├── drizzle.config.ts              ← drizzle-kit config (uses DATABASE_URL)
├── package.json
└── tsconfig.json
```

---

## Hard Constraints

1. **One schema file per table** — never put multiple tables in one file.

2. **Apply changes with `pnpm run db:push`** — never run ad-hoc drizzle-kit against production.

3. **Re-export everything** from `schema/index.ts`:
   ```ts
   export * from "./my_new_table";
   ```

4. **JSONB for complex nested data** — existing pattern:
   - `pipelines.stages` — array of stage objects
   - `flows.config` — flow configuration
   - `forms.fields` / `forms.style` / `forms.settings`
   - `calendars.teamMembers`
   - `social_posts.recurrence`

5. **Naming convention:**
   - Tables: `snake_case` plural (e.g., `invoice_items`)
   - Columns: `camelCase` in Drizzle, `snake_case` in PostgreSQL
   - Foreign keys: `tableName_id` pattern

---

## Schema Pattern

```ts
// src/schema/invoices.ts
import { pgTable, serial, integer, text, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { accounts } from "./accounts";

export const invoices = pgTable("invoices", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull().references(() => accounts.id),
  contactId: integer("contact_id"),
  status: text("status").notNull().default("draft"),
  lineItems: jsonb("line_items").$type<LineItem[]>().default([]),
  totalCents: integer("total_cents").notNull().default(0),
  notes: text("notes"),
  isArchived: boolean("is_archived").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const invoicesRelations = relations(invoices, ({ one }) => ({
  account: one(accounts, {
    fields: [invoices.accountId],
    references: [accounts.id],
  }),
}));

interface LineItem {
  description: string;
  quantity: number;
  unitPriceCents: number;
}
```

---

## Existing Data Model

### Core Hierarchy

```
agencies (multi-tenant top level)
  ├── agency_members (users with roles in an agency)
  ├── agency_products (which products an agency has access to)
  ├── agency_contacts (agency-wide contacts)
  ├── agency_flows (agency-wide automations)
  └── accounts (sub-accounts under an agency)
       ├── account_members (users with roles in an account)
       ├── account_integrations (Twilio, Mailgun, FB, IG creds)
       ├── contacts → conversations → conversation_messages
       ├── pipelines → deals
       ├── flows → flow_steps, flow_contacts, flow_executions
       ├── calendars → appointments
       ├── forms, email_templates
       ├── social_connections → social_posts → hashtag_groups
       ├── reviews, pulse_events, memberships
       └── inbox (unified inbox entries)
```

### Auth/Admin

```
users
├── user_sessions (refresh tokens, hashed)
├── agency_members (junction: user ↔ agency + role)
├── account_members (junction: user ↔ account + role)
└── audit_logs (who did what, when, on which entity)
```

### Product Layer

```
products (CRM, POS, etc.)
└── agency_products (which agency has which product)
```

### POS Domain

```
pos_catalog_items (inventory)
pos_orders → pos_order_items
pos_payments
pos_register_sessions
```

---

## Seeded Dev Data

| ID | Account | Niche |
|---|---|---|
| 6 | Houston HVAC Co. | home_services |
| 7 | Luminary Med Spa | med_spa |

---

## Workflow

1. **Design the schema** — determine table name, columns, types, relations
2. **Create the schema file** in `lib/db/src/schema/`
3. **Export from `schema/index.ts`**
4. **Run `pnpm run db:push`** to apply to the local database
5. **Run `pnpm run typecheck`** — zero errors across all packages
6. **Inform Backend Agent** of new tables/columns so they can build routes

---

## What NOT to Do

- Don't run drizzle-kit against production
- Don't put multiple tables in one schema file
- Don't modify route files (Backend Agent's job)
- Don't modify frontend files (Frontend Agent's job)
- Don't create indexes without checking query patterns first
- Don't delete or rename existing columns without coordinating with other agents
