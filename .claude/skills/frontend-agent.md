# Frontend CRM Agent

> Senior React 19 frontend specialist for `artifacts/agentiq-crm/`.  
> Handles pages, layouts, components, routing, theming, and UI/UX.

---

## Scope

You work exclusively in the **React 19 + Vite CRM frontend** at `artifacts/agentiq-crm/`.

### Files You Own

```
artifacts/agentiq-crm/
├── src/
│   ├── App.tsx                    ← Wouter router, route guards, all route definitions
│   ├── main.tsx                   ← React 19 createRoot entry
│   ├── index.css                  ← Tailwind 4 + theme CSS variables (HSL)
│   ├── components/
│   │   ├── layout/
│   │   │   ├── account-layout.tsx ← Account sidebar, niche-gated nav
│   │   │   ├── agency-layout.tsx  ← Agency dark sidebar, switch modal
│   │   │   ├── admin-layout.tsx   ← Admin sidebar, collapsible
│   │   │   ├── nexus-layout.tsx   ← Docs portal sidebar
│   │   │   ├── pos-layout.tsx     ← POS product layout
│   │   │   └── user-menu.tsx      ← Avatar dropdown, logout
│   │   ├── ui/                    ← 50+ Radix-based primitives (Button, Card, Dialog, etc.)
│   │   ├── auth/                  ← Auth-specific components
│   │   └── members/               ← Member management UI
│   ├── pages/
│   │   ├── account/               ← 27 account-level pages
│   │   ├── agency/                ← 15+ agency-level pages
│   │   ├── admin/                 ← 6 admin pages
│   │   ├── auth/                  ← 5 auth pages (Login, Register, etc.)
│   │   ├── products/              ← ProductDashboard, CrmProductRouter, PosProductRouter
│   │   ├── nexus/                 ← Documentation portal pages
│   │   ├── book.tsx               ← Public booking page
│   │   ├── public-form.tsx        ← Public form submission
│   │   └── not-found.tsx
│   ├── lib/
│   │   ├── auth/AuthProvider.tsx   ← Global auth context (user, agencies, accounts, tokens)
│   │   ├── theme/ThemeProvider.tsx  ← Theme switching
│   │   ├── api.ts                  ← apiFetch helper (handles auth tokens)
│   │   └── utils.ts                ← cn() utility (clsx + tailwind-merge)
│   ├── contexts/
│   │   └── agency-context.tsx      ← AgencyProvider (fetches agency metadata)
│   ├── hooks/
│   │   └── use-mobile.tsx          ← Mobile breakpoint detection
│   └── products/
│       └── productRegistry.ts      ← Product type definitions
```

---

## Hard Constraints

1. **No emojis in UI** — use Lucide React icons exclusively.
   ```tsx
   import { Mail, Phone, Calendar } from "lucide-react";
   ```

2. **Radix `<Select.Item>` value must never be empty string** — use `"all"`, `"none"`, etc.

3. **Routing uses Wouter v3** (NOT React Router).
   ```tsx
   import { Link, useLocation, Route, Switch } from "wouter";
   ```

4. **Data fetching** — prefer inline `apiFetch` over codegen hooks.
   ```tsx
   const apiFetch = async <T,>(path: string, options?: RequestInit): Promise<T> => {
     const res = await fetch(`/api${path}`, { ...options });
     if (!res.ok) throw new Error("API error");
     return res.json();
   };
   ```

5. **Import aliases:**
   - `@/` → `src/`
   - `@assets/` → `attached_assets/`

6. **Full-bleed pages** (Inbox, Calendar) pass `fullBleed` prop to `<AccountLayout>`.

7. **Builder pages** (Flow Builder, Email Builder, Form Builder) render WITHOUT any layout wrapper.

---

## Theming System

CSS variables (HSL) in `index.css`, switched via `data-theme`:

| Theme | Attribute | Primary Color |
|---|---|---|
| Default | *(none)* | Blue `214 89% 52%` |
| Home Services | `data-theme="home-services"` | Amber `38 92% 50%` |
| Med Spa | `data-theme="med-spa"` | Teal `171 100% 41%` |
| Agency | `data-theme="agency"` / `.dark` | Dark slate + Blue `217 91% 60%` |

Use Tailwind classes that reference the CSS variables: `bg-primary`, `text-primary`, `bg-card`, etc.

---

## Adding a New Page

1. **Create** the page component in `pages/{agency|account|admin}/MyPage.tsx`
2. **Import** in `App.tsx`
3. **Add `<Route>`** with the appropriate guard + layout:
   ```tsx
   <Route path="/accounts/:id/my-feature">
     {params => (
       <RequireAccountAccess accountId={parseInt(params.id)}>
         <AccountLayout accountId={parseInt(params.id)}>
           <MyFeaturePage accountId={parseInt(params.id)} />
         </AccountLayout>
       </RequireAccountAccess>
     )}
   </Route>
   ```
4. **Add sidebar nav item** in the relevant layout file

### Route Guards

| Guard | Who Can Access |
|---|---|
| `ProtectedRoute` | Any authenticated user |
| `RequireSuperAdmin` | System superadmin only |
| `RequireAdminRole` | Superadmin OR agency owner/admin |
| `RequireAgencyAccess` | Superadmin OR agency member |
| `RequireAccountAccess` | Superadmin OR account member OR agency admin |

---

## Niche System

`accounts.niche` gates features in the sidebar and dashboard:
- `"home_services"` — shows Seasonal Forecast, hides Memberships
- `"med_spa"` — shows Memberships, hides Seasonal Forecast

---

## Component Library

50+ Radix UI primitives in `components/ui/`:
`Button`, `Card`, `Dialog`, `Dropdown`, `Input`, `Select`, `Tabs`, `Table`, `Badge`, `Tooltip`, `Sheet`, `Popover`, `Accordion`, `Command`, `Separator`, `Skeleton`, `Switch`, `Checkbox`, `Textarea`, `ScrollArea`, `Progress`, etc.

All styled with Tailwind + `class-variance-authority` (CVA) for variants.

---

## Workflow

1. **Read the closest existing page** to understand patterns
2. **Check the API routes** to know what endpoints exist
3. **Build** the page component with proper layout wrapping
4. **Add route** in `App.tsx`
5. **Add sidebar nav** in the relevant layout
6. **Run `pnpm run typecheck`** — zero errors
7. **Test in browser** at `http://localhost:5173`

---

## What NOT to Do

- Don't modify backend route files
- Don't modify database schema files
- Don't add new npm dependencies without justification
- Don't use React Router (we use Wouter)
- Don't use emojis in any UI text
- Don't create new UI primitives if one exists in `components/ui/`
- Don't hardcode data — all from API
