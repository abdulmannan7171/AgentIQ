/**
 * Nexus — AgentIQ's open documentation hub.
 * Static content registry for all documentation pages.
 */

export interface NexusDoc {
  slug: string;
  title: string;
  description: string;
  category: string;
  icon: string;       // Lucide icon name reference
  tags: string[];
  readTime: string;
  content: string;    // Markdown-ish HTML content
  lastUpdated: string;
}

export interface NexusCategory {
  id: string;
  label: string;
  icon: string;
  description: string;
  docs: NexusDoc[];
}

/* ─────────────────────────────────────────────────────────
 * Categories & Documents
 * ───────────────────────────────────────────────────────── */

const gettingStarted: NexusDoc[] = [
  {
    slug: "quickstart",
    title: "Quickstart Guide",
    description: "Get AgentIQ running locally in under 5 minutes.",
    category: "getting-started",
    icon: "Rocket",
    tags: ["setup", "install", "dev"],
    readTime: "3 min",
    lastUpdated: "2026-05-01",
    content: `
<h2>Prerequisites</h2>
<ul>
  <li><strong>Node.js 20+</strong> and <strong>pnpm 9+</strong></li>
  <li><strong>Docker</strong> (for PostgreSQL 16)</li>
  <li>A <code>.env</code> file in the repository root</li>
</ul>

<h2>1. Clone &amp; Install</h2>
<pre><code>git clone https://github.com/your-org/AgentIQ.git
cd AgentIQ
pnpm install</code></pre>

<h2>2. Start the Database</h2>
<pre><code>pnpm run docker:up      # Starts PostgreSQL 16 in Docker
pnpm run db:push        # Applies the Drizzle schema</code></pre>

<h2>3. Run the Dev Servers</h2>
<p>Open three terminals from the repo root:</p>
<pre><code># Terminal 1 — API
pnpm run dev:api        # Express 5 on port 8080

# Terminal 2 — CRM Frontend
pnpm run dev:crm        # React/Vite on port 5173

# Terminal 3 — Mockup App (optional)
pnpm run dev:mockup     # Vite on port 5174</code></pre>

<h2>4. Verify</h2>
<p>Open <code>http://localhost:5173</code> in your browser. The Vite dev proxy forwards <code>/api</code> requests to the Express backend on port 8080.</p>

<h3>Seeded Accounts</h3>
<table>
  <thead><tr><th>ID</th><th>Name</th><th>Niche</th></tr></thead>
  <tbody>
    <tr><td>6</td><td>Houston HVAC Co.</td><td>Home Services</td></tr>
    <tr><td>7</td><td>Luminary Med Spa</td><td>Med Spa</td></tr>
  </tbody>
</table>
`,
  },
  {
    slug: "project-structure",
    title: "Project Structure",
    description: "Understand the monorepo layout, packages, and how they connect.",
    category: "getting-started",
    icon: "FolderTree",
    tags: ["architecture", "monorepo", "packages"],
    readTime: "5 min",
    lastUpdated: "2026-05-01",
    content: `
<h2>Monorepo Overview</h2>
<p>AgentIQ uses <strong>pnpm workspaces</strong> with six packages:</p>

<table>
  <thead><tr><th>Package</th><th>Path</th><th>Role</th></tr></thead>
  <tbody>
    <tr><td><code>@workspace/api-server</code></td><td><code>artifacts/api-server</code></td><td>Express 5 backend</td></tr>
    <tr><td><code>@workspace/agentiq-crm</code></td><td><code>artifacts/agentiq-crm</code></td><td>React 19 + Vite frontend</td></tr>
    <tr><td><code>@workspace/db</code></td><td><code>lib/db</code></td><td>Drizzle ORM schema + PostgreSQL client</td></tr>
    <tr><td><code>@workspace/api-zod</code></td><td><code>lib/api-zod</code></td><td>Zod validation schemas (shared)</td></tr>
    <tr><td><code>@workspace/api-client-react</code></td><td><code>lib/api-client-react</code></td><td>Orval-generated TanStack Query hooks</td></tr>
    <tr><td><code>@workspace/api-spec</code></td><td><code>lib/api-spec</code></td><td>OpenAPI spec + Orval config</td></tr>
  </tbody>
</table>

<h2>Request Flow</h2>
<pre><code>Browser → Vite dev proxy (/api, /uploads → port 8080) → Express 5
                                                              ↓
                                                    Drizzle ORM → PostgreSQL 16</code></pre>

<h2>Frontend Routing</h2>
<p>The CRM uses <strong>Wouter</strong> (not React Router). Three primary layouts:</p>
<ul>
  <li><strong>AgencyLayout</strong> — dark mission-control theme for <code>/agency/:agencyId/*</code></li>
  <li><strong>AccountLayout</strong> — per-client CRM at <code>/accounts/:id/*</code></li>
  <li><strong>AdminLayout</strong> — platform admin at <code>/admin/*</code></li>
</ul>

<h2>Adding a New Page</h2>
<ol>
  <li>Create the page component in <code>pages/{agency|account|admin}/</code></li>
  <li>Add the import and <code>&lt;Route&gt;</code> to <code>App.tsx</code></li>
  <li>Wrap in the appropriate layout + provider inline in the route callback</li>
</ol>
`,
  },
  {
    slug: "environment-setup",
    title: "Environment Variables",
    description: "All environment variables and how to configure them.",
    category: "getting-started",
    icon: "KeyRound",
    tags: ["env", "config", "secrets"],
    readTime: "4 min",
    lastUpdated: "2026-04-20",
    content: `
<h2>Root <code>.env</code> File</h2>
<p>The API server loads environment variables from the root <code>.env</code> file. Never commit this file.</p>

<h3>Required Variables</h3>
<table>
  <thead><tr><th>Variable</th><th>Description</th><th>Example</th></tr></thead>
  <tbody>
    <tr><td><code>DATABASE_URL</code></td><td>PostgreSQL connection string</td><td><code>postgresql://user:pass@localhost:5432/agentiq</code></td></tr>
    <tr><td><code>JWT_SECRET</code></td><td>Secret key for JWT signing</td><td><code>your-random-secret-key</code></td></tr>
    <tr><td><code>AUTH_BYPASS</code></td><td>Skip auth checks in local dev</td><td><code>true</code></td></tr>
  </tbody>
</table>

<h3>Integration Variables (Optional)</h3>
<table>
  <thead><tr><th>Variable</th><th>Service</th></tr></thead>
  <tbody>
    <tr><td><code>TWILIO_ACCOUNT_SID</code>, <code>TWILIO_AUTH_TOKEN</code></td><td>Twilio SMS</td></tr>
    <tr><td><code>MAILGUN_API_KEY</code>, <code>MAILGUN_DOMAIN</code></td><td>Mailgun Email</td></tr>
  </tbody>
</table>
<p><strong>Note:</strong> Integration credentials are primarily stored in the <code>integrations</code> / <code>account_integrations</code> database tables, not env vars.</p>
`,
  },
];

const architecture: NexusDoc[] = [
  {
    slug: "api-architecture",
    title: "API Architecture",
    description: "Express 5 backend structure, routing, and middleware patterns.",
    category: "architecture",
    icon: "Server",
    tags: ["api", "express", "backend"],
    readTime: "6 min",
    lastUpdated: "2026-05-03",
    content: `
<h2>Overview</h2>
<p>The API server is built on <strong>Express 5</strong> and lives in <code>artifacts/api-server/</code>.</p>

<h2>Route Structure</h2>
<p><code>src/routes/index.ts</code> mounts 20+ Express routers under <code>/api</code>. Each router file exports a single <code>express.Router</code>.</p>

<h2>Key Constraints</h2>
<ul>
  <li><strong>All handlers typed as <code>Promise&lt;void&gt;</code></strong> — Express 5 requirement</li>
  <li><strong>No direct zod import</strong> — use <code>@workspace/api-zod</code> validators</li>
  <li><strong>Error format:</strong> <code>{ error: string }</code> (never <code>{ message: string }</code>)</li>
  <li><strong>No mock data</strong> — all data from PostgreSQL via Drizzle ORM</li>
</ul>

<h2>Adding a New Route</h2>
<pre><code>// src/routes/my-feature.ts
import { Router } from "express";
import { db } from "@workspace/db";

const router = Router();

router.get("/my-feature", async (req, res): Promise&lt;void&gt; => {
  const data = await db.query.myTable.findMany();
  res.json(data);
});

export default router;</code></pre>
<p>Then mount it in <code>routes/index.ts</code>:</p>
<pre><code>import myFeatureRouter from "./my-feature";
app.use("/api", myFeatureRouter);</code></pre>
`,
  },
  {
    slug: "database-schema",
    title: "Database & Schema",
    description: "Drizzle ORM schema design, migrations, and JSONB patterns.",
    category: "architecture",
    icon: "Database",
    tags: ["database", "drizzle", "postgresql", "schema"],
    readTime: "7 min",
    lastUpdated: "2026-05-03",
    content: `
<h2>Schema Location</h2>
<p>Schema files live in <code>lib/db/src/schema/</code> (one file per table), re-exported from <code>lib/db/src/index.ts</code>.</p>

<h2>Key Tables</h2>
<p><code>accounts</code>, <code>contacts</code>, <code>smart_lists</code>, <code>pipelines</code>, <code>deals</code>, <code>flows</code>, <code>flow_steps</code>, <code>flow_contacts</code>, <code>flow_executions</code>, <code>integrations</code>, <code>account_integrations</code>, <code>calendars</code>, <code>appointments</code>, <code>conversations</code>, <code>conversation_messages</code>, <code>social_connections</code>, <code>social_posts</code>, <code>hashtag_groups</code>, <code>forms</code>, <code>reviews</code>, <code>pulse_events</code>, <code>memberships</code>.</p>

<h2>JSONB Columns</h2>
<p>Complex nested data uses JSONB columns:</p>
<ul>
  <li><code>pipelines.stages</code></li>
  <li><code>flows.config</code></li>
  <li><code>social_posts.recurrence</code></li>
  <li><code>calendars.teamMembers</code></li>
  <li><code>forms.fields</code> / <code>forms.style</code> / <code>forms.settings</code></li>
</ul>

<h2>Schema Changes</h2>
<pre><code># Apply schema changes locally
pnpm run db:push

# Never run ad-hoc drizzle-kit against production</code></pre>
`,
  },
  {
    slug: "auth-system",
    title: "Authentication & Authorization",
    description: "JWT tokens, RBAC roles, audit logging, and the auth middleware.",
    category: "architecture",
    icon: "ShieldCheck",
    tags: ["auth", "jwt", "rbac", "security"],
    readTime: "8 min",
    lastUpdated: "2026-04-28",
    content: `
<h2>Overview</h2>
<p>AgentIQ uses a <strong>JWT + RBAC</strong> authentication system with full audit logging.</p>

<h2>Auth Flow</h2>
<ol>
  <li>User submits credentials to <code>/api/auth/login</code></li>
  <li>Server validates, returns JWT access token + refresh token</li>
  <li>Frontend stores tokens in <code>AuthProvider</code> context</li>
  <li>All API requests include <code>Authorization: Bearer &lt;token&gt;</code></li>
  <li>Middleware validates token and attaches user to request</li>
</ol>

<h2>Role Hierarchy</h2>
<table>
  <thead><tr><th>Role</th><th>Scope</th><th>Access</th></tr></thead>
  <tbody>
    <tr><td><code>superadmin</code></td><td>Platform</td><td>Everything</td></tr>
    <tr><td><code>owner</code></td><td>Agency</td><td>Full agency management</td></tr>
    <tr><td><code>admin</code></td><td>Agency</td><td>Agency admin features</td></tr>
    <tr><td><code>member</code></td><td>Account</td><td>Account-level access</td></tr>
  </tbody>
</table>

<h2>Frontend Guards</h2>
<p>Route-level protection via wrapper components:</p>
<ul>
  <li><code>ProtectedRoute</code> — requires authentication</li>
  <li><code>RequireSuperAdmin</code> — platform superadmin only</li>
  <li><code>RequireAdminRole</code> — superadmin or agency owner/admin</li>
  <li><code>RequireAgencyAccess</code> — agency membership check</li>
  <li><code>RequireAccountAccess</code> — account membership check</li>
</ul>

<h2>Local Development</h2>
<p>Set <code>AUTH_BYPASS=true</code> in your <code>.env</code> to skip auth enforcement during local dev.</p>
`,
  },
  {
    slug: "frontend-architecture",
    title: "Frontend Architecture",
    description: "React 19, Wouter routing, layouts, theming, and component patterns.",
    category: "architecture",
    icon: "Layout",
    tags: ["react", "frontend", "wouter", "tailwind"],
    readTime: "6 min",
    lastUpdated: "2026-05-03",
    content: `
<h2>Tech Stack</h2>
<ul>
  <li><strong>React 19</strong> with Vite bundler</li>
  <li><strong>Wouter</strong> for client-side routing (lightweight, not React Router)</li>
  <li><strong>Tailwind CSS 4</strong> with Radix UI primitives</li>
  <li><strong>TanStack Query v5</strong> for server state</li>
  <li><strong>Lucide React</strong> for all iconography</li>
</ul>

<h2>Theming System</h2>
<p>CSS variables (HSL) power the theme system. Switch via <code>data-theme</code> attribute:</p>
<ul>
  <li><strong>Default</strong> — Blue primary (Admin, general)</li>
  <li><strong>home-services</strong> — Amber primary (HVAC, plumbing)</li>
  <li><strong>med-spa</strong> — Teal primary (Medical spas)</li>
  <li><strong>agency</strong> — Dark slate (Agency dashboard)</li>
</ul>

<h2>Layout System</h2>
<p>Three primary layouts, each with sidebar + header + content area:</p>
<ul>
  <li><code>AgencyLayout</code> — dark theme, agency-scoped nav</li>
  <li><code>AccountLayout</code> — niche-themed, account-scoped nav</li>
  <li><code>AdminLayout</code> — indigo accent, admin nav</li>
</ul>

<h2>Key Rules</h2>
<ul>
  <li>No emojis in UI — Lucide icons only</li>
  <li>Radix <code>&lt;Select.Item&gt;</code> value must never be empty string</li>
  <li>Full-bleed pages pass <code>fullBleed</code> prop to <code>&lt;AccountLayout&gt;</code></li>
  <li>Builder pages render without layout wrappers</li>
</ul>
`,
  },
];

const integrations: NexusDoc[] = [
  {
    slug: "twilio-sms",
    title: "Twilio SMS Integration",
    description: "Configure and use Twilio for SMS messaging in flows and conversations.",
    category: "integrations",
    icon: "MessageSquare",
    tags: ["twilio", "sms", "messaging"],
    readTime: "4 min",
    lastUpdated: "2026-04-15",
    content: `
<h2>Overview</h2>
<p>Twilio powers SMS delivery for both automated flows and manual conversations.</p>

<h2>Configuration</h2>
<p>Credentials are stored in the <code>account_integrations</code> table, not environment variables:</p>
<ul>
  <li><code>accountSid</code> — Twilio Account SID</li>
  <li><code>authToken</code> — Twilio Auth Token</li>
  <li><code>phoneNumber</code> — Twilio phone number (E.164 format)</li>
</ul>

<h2>Flow Executor</h2>
<p>The flow executor at <code>api-server/src/lib/flowExecutor.ts</code> polls <code>flow_executions</code> every 10 seconds. When an SMS step is reached, it uses the account's Twilio credentials to send the message.</p>
<p>Messages are auto-logged to <code>conversations</code> with an "Auto" tag.</p>
`,
  },
  {
    slug: "mailgun-email",
    title: "Mailgun Email Integration",
    description: "Email delivery setup via Mailgun for campaigns and transactional messages.",
    category: "integrations",
    icon: "Mail",
    tags: ["mailgun", "email", "campaigns"],
    readTime: "4 min",
    lastUpdated: "2026-04-15",
    content: `
<h2>Overview</h2>
<p>Mailgun handles all outbound email — both transactional (flow steps) and campaign-style (email templates).</p>

<h2>Credentials</h2>
<p>Stored in <code>account_integrations</code>:</p>
<ul>
  <li><code>apiKey</code> — Mailgun API key</li>
  <li><code>domain</code> — Sending domain</li>
  <li><code>fromEmail</code> — Default from address</li>
</ul>

<h2>Email Builder</h2>
<p>The CRM includes a visual email builder at <code>/accounts/:id/email-templates/:templateId/edit</code>. Templates are stored in the database and rendered server-side for delivery.</p>
`,
  },
  {
    slug: "social-connections",
    title: "Facebook & Instagram",
    description: "Setup Facebook Messenger and Instagram Direct integrations.",
    category: "integrations",
    icon: "Share2",
    tags: ["facebook", "instagram", "social", "messenger"],
    readTime: "5 min",
    lastUpdated: "2026-04-15",
    content: `
<h2>Facebook Messenger</h2>
<p>Credentials in <code>account_integrations</code>:</p>
<ul>
  <li><code>pageAccessToken</code> — Facebook Page access token</li>
  <li><code>pageId</code> — Facebook Page ID</li>
</ul>

<h2>Instagram Direct</h2>
<p>Credentials in <code>account_integrations</code>:</p>
<ul>
  <li><code>accessToken</code> — Instagram/Graph API token</li>
  <li><code>igUserId</code> — Instagram User ID</li>
</ul>

<h2>Usage in Flows</h2>
<p>Both platforms are available as flow step types. The flow executor sends messages via the respective APIs and logs them to the conversation thread.</p>
`,
  },
];

const guides: NexusDoc[] = [
  {
    slug: "niche-system",
    title: "Niche System Guide",
    description: "How niches gate features for Home Services vs Med Spa accounts.",
    category: "guides",
    icon: "Layers",
    tags: ["niche", "home-services", "med-spa", "features"],
    readTime: "5 min",
    lastUpdated: "2026-05-01",
    content: `
<h2>What Are Niches?</h2>
<p>Each account has a <code>niche</code> field (<code>"home_services"</code> or <code>"med_spa"</code>) that gates which features appear in the account dashboard and sidebar.</p>

<h2>Feature Gating</h2>
<table>
  <thead><tr><th>Feature</th><th>Home Services</th><th>Med Spa</th></tr></thead>
  <tbody>
    <tr><td>Seasonal Forecast</td><td>Yes</td><td>No</td></tr>
    <tr><td>Memberships</td><td>No</td><td>Yes</td></tr>
    <tr><td>Pipeline</td><td>Yes</td><td>Yes</td></tr>
    <tr><td>Reviews</td><td>Yes</td><td>Yes</td></tr>
  </tbody>
</table>

<h2>API Endpoints</h2>
<p>Niche-specific endpoints live in <code>routes/niche.ts</code>:</p>
<ul>
  <li><code>GET /api/niche/seasonal-forecast/:accountId</code> — Home Services only</li>
  <li><code>GET /api/niche/memberships/:accountId</code> — Med Spa only</li>
</ul>
`,
  },
  {
    slug: "flow-builder",
    title: "Flow Builder Guide",
    description: "Creating automated workflows with the visual flow builder.",
    category: "guides",
    icon: "Workflow",
    tags: ["flows", "automation", "builder"],
    readTime: "6 min",
    lastUpdated: "2026-05-01",
    content: `
<h2>Overview</h2>
<p>The Flow Builder is a visual automation tool at <code>/accounts/:id/flows/:flowId/builder</code>. It renders without a layout wrapper (no sidebar/nav).</p>

<h2>Flow Steps</h2>
<p>Available step types:</p>
<ul>
  <li><strong>SMS</strong> — Send text message via Twilio</li>
  <li><strong>Email</strong> — Send email via Mailgun</li>
  <li><strong>Facebook</strong> — Send Facebook Messenger DM</li>
  <li><strong>Instagram</strong> — Send Instagram Direct message</li>
  <li><strong>Wait</strong> — Delay execution by a set duration</li>
  <li><strong>Condition</strong> — Branch based on contact properties</li>
</ul>

<h2>Execution Engine</h2>
<p><code>flowExecutor.ts</code> polls <code>flow_executions</code> every 10 seconds via <code>setInterval</code> at startup. Steps run sequentially, with each delivery auto-logged to the contact's conversation.</p>

<h2>Triggering Flows</h2>
<p>Flows are triggered via <code>lib/triggerFlows.ts</code> — typically from form submissions, pipeline stage changes, or manual triggers.</p>
`,
  },
  {
    slug: "form-builder",
    title: "Form Builder Guide",
    description: "Building and embedding custom forms with the visual form builder.",
    category: "guides",
    icon: "FileText",
    tags: ["forms", "builder", "embedding"],
    readTime: "4 min",
    lastUpdated: "2026-05-01",
    content: `
<h2>Overview</h2>
<p>The Form Builder at <code>/accounts/:id/forms/:formId/edit</code> lets you create custom forms with a visual editor. Like the Flow Builder, it renders without a layout wrapper.</p>

<h2>Form Fields</h2>
<p>Field configuration is stored as JSONB in <code>forms.fields</code>. Supported types include text, email, phone, select, textarea, checkbox, and more.</p>

<h2>Styling</h2>
<p>Forms support custom styling via <code>forms.style</code> (colors, fonts, border radius) and <code>forms.settings</code> (redirect URLs, email notifications).</p>

<h2>Public Embedding</h2>
<p>Published forms are accessible at <code>/forms/:formId</code> — a public route that renders the form without authentication.</p>
`,
  },
];

const teamDocs: NexusDoc[] = [
  {
    slug: "qa-checklist",
    title: "QA Testing Checklist",
    description: "Standard QA checklist for feature testing and regression checks.",
    category: "team",
    icon: "ClipboardCheck",
    tags: ["qa", "testing", "checklist"],
    readTime: "5 min",
    lastUpdated: "2026-05-05",
    content: `
<h2>Pre-Merge Checklist</h2>
<ul>
  <li>Run <code>pnpm run typecheck</code> — zero errors</li>
  <li>Run <code>pnpm run build</code> — clean build</li>
  <li>Test the golden path for the feature in browser</li>
  <li>Test edge cases (empty states, invalid input, network errors)</li>
  <li>Verify no regressions in adjacent features</li>
  <li>Check mobile responsiveness (sidebar collapse, touch targets)</li>
  <li>Verify correct theme rendering (default, home-services, med-spa, agency)</li>
</ul>

<h2>API Testing</h2>
<ul>
  <li>Test all CRUD operations</li>
  <li>Verify error responses use <code>{ error: string }</code> format</li>
  <li>Check auth guard behavior (with and without <code>AUTH_BYPASS</code>)</li>
  <li>Validate input handling (missing fields, wrong types, XSS payloads)</li>
</ul>

<h2>Integration Testing</h2>
<ul>
  <li>Verify Twilio SMS delivery with test credentials</li>
  <li>Verify Mailgun email delivery with test domain</li>
  <li>Test flow executor step sequencing</li>
  <li>Verify conversation auto-logging</li>
</ul>
`,
  },
  {
    slug: "coding-standards",
    title: "Coding Standards",
    description: "Code style, constraints, and conventions for the AgentIQ codebase.",
    category: "team",
    icon: "Code2",
    tags: ["standards", "conventions", "code-style"],
    readTime: "6 min",
    lastUpdated: "2026-05-03",
    content: `
<h2>TypeScript</h2>
<ul>
  <li>Strict mode enabled across all packages</li>
  <li>Express route handlers must return <code>Promise&lt;void&gt;</code></li>
  <li>Use <code>@workspace/api-zod</code> for validation — never import <code>zod</code> directly in api-server</li>
</ul>

<h2>Frontend</h2>
<ul>
  <li>No emojis in UI — use Lucide icons exclusively</li>
  <li>Radix <code>&lt;Select.Item&gt;</code> value must never be empty string — use <code>"all"</code>, <code>"none"</code></li>
  <li>Data fetching: prefer inline <code>apiFetch</code> over codegen hooks</li>
  <li>Import aliases: <code>@/</code> for <code>src/</code>, <code>@assets/</code> for <code>attached_assets/</code></li>
</ul>

<h2>Database</h2>
<ul>
  <li>One schema file per table in <code>lib/db/src/schema/</code></li>
  <li>Use <code>pnpm run db:push</code> locally — never ad-hoc drizzle-kit against production</li>
  <li>JSONB columns for complex nested data</li>
</ul>

<h2>Security</h2>
<ul>
  <li>Input validation at system boundaries</li>
  <li>Parameterized queries via Drizzle ORM</li>
  <li>No secrets in client bundles</li>
  <li>All error responses: <code>{ error: string }</code></li>
</ul>
`,
  },
  {
    slug: "deployment",
    title: "Deployment Guide",
    description: "Deploying to Vercel and managing production infrastructure.",
    category: "team",
    icon: "CloudUpload",
    tags: ["deployment", "vercel", "production"],
    readTime: "4 min",
    lastUpdated: "2026-04-20",
    content: `
<h2>Vercel Deployment</h2>
<p>The CRM frontend deploys to Vercel with the following routing:</p>
<ul>
  <li><code>/api/*</code> — Proxied to the API server</li>
  <li><code>/uploads/*</code> — Proxied to the API server</li>
  <li>All other routes — SPA fallback to <code>/index.html</code></li>
</ul>

<h2>Build Commands</h2>
<pre><code># Full build (typecheck + build all packages)
pnpm run build

# Typecheck only
pnpm run typecheck</code></pre>

<h2>Pre-Deploy Checklist</h2>
<ol>
  <li>Run <code>pnpm run typecheck</code> locally</li>
  <li>Run <code>pnpm run build</code> locally</li>
  <li>Verify all environment variables are set in Vercel dashboard</li>
  <li>Test the feature in local dev first</li>
  <li>Merge to <code>main</code> via PR with review</li>
</ol>
`,
  },
];

/* ─────────────────────────────────────────────────────────
 * Exported category list
 * ───────────────────────────────────────────────────────── */

export const nexusCategories: NexusCategory[] = [
  {
    id: "getting-started",
    label: "Getting Started",
    icon: "Rocket",
    description: "Setup, installation, and first steps",
    docs: gettingStarted,
  },
  {
    id: "architecture",
    label: "Architecture",
    icon: "Blocks",
    description: "System design, patterns, and technical decisions",
    docs: architecture,
  },
  {
    id: "integrations",
    label: "Integrations",
    icon: "Plug",
    description: "Third-party services and API connections",
    docs: integrations,
  },
  {
    id: "guides",
    label: "Feature Guides",
    icon: "BookOpen",
    description: "In-depth walkthroughs of major features",
    docs: guides,
  },
  {
    id: "team",
    label: "Team Handbook",
    icon: "Users",
    description: "Standards, processes, and deployment guides",
    docs: teamDocs,
  },
];

/** Flat list of all docs for search */
export const allNexusDocs: NexusDoc[] = nexusCategories.flatMap((c) => c.docs);

/** Lookup a single doc by slug */
export function findNexusDoc(slug: string): NexusDoc | undefined {
  return allNexusDocs.find((d) => d.slug === slug);
}

/** Lookup category by id */
export function findNexusCategory(id: string): NexusCategory | undefined {
  return nexusCategories.find((c) => c.id === id);
}

/** Simple search across title, description, and tags */
export function searchNexusDocs(query: string): NexusDoc[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  return allNexusDocs.filter(
    (d) =>
      d.title.toLowerCase().includes(q) ||
      d.description.toLowerCase().includes(q) ||
      d.tags.some((t) => t.includes(q)),
  );
}
