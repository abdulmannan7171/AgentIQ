/**
 * App.tsx — Account Routes Section
 *
 * This file shows the COMPLETE accounts route block.
 * Paste this into your App.tsx, replacing your existing accounts route block.
 *
 * Assumes:
 *   - Router: wouter (Route + useLocation pattern from your docs)
 *   - Auth guards: RequireAccountAccess wrapping each route
 *   - Layout: AccountLayout accepts accountId prop
 *   - All page components are default exports
 */

import { lazy, Suspense } from 'react';
import { Route, Switch } from 'wouter';
import AccountLayout from './components/layout/account-layout';
import { RequireAccountAccess } from './lib/auth/guards'; // adjust path to match yours

// ─── Lazy imports: existing pages ─────────────────────────────────────────────
const AccountDashboard         = lazy(() => import('./pages/accounts/dashboard'));
const AccountContacts          = lazy(() => import('./pages/accounts/contacts'));
const ContactDetailPage        = lazy(() => import('./pages/accounts/contact-detail'));
const AccountPipeline          = lazy(() => import('./pages/accounts/pipeline'));
const AccountInbox             = lazy(() => import('./pages/accounts/inbox'));
const AccountFlows             = lazy(() => import('./pages/accounts/flows'));
const AccountFlowBuilder       = lazy(() => import('./pages/accounts/flow-builder'));
const AccountCalendar          = lazy(() => import('./pages/accounts/calendar'));
const CalendarSettingsPage     = lazy(() => import('./pages/accounts/calendar-settings'));
const AccountReviews           = lazy(() => import('./pages/accounts/reviews'));
const AccountReports           = lazy(() => import('./pages/accounts/reports'));
const AccountPulse             = lazy(() => import('./pages/accounts/pulse'));
const AccountMemberships       = lazy(() => import('./pages/accounts/memberships'));
const AccountIntegrations      = lazy(() => import('./pages/accounts/integrations'));
const AccountSocialPlanner     = lazy(() => import('./pages/accounts/social-planner'));
const AccountEmailTemplates    = lazy(() => import('./pages/accounts/email-templates'));
const EmailBuilder             = lazy(() => import('./pages/accounts/email-builder'));
const AccountForms             = lazy(() => import('./pages/accounts/forms'));
const FormBuilder              = lazy(() => import('./pages/accounts/form-builder'));
const AccountSettings          = lazy(() => import('./pages/accounts/settings'));
const AccountMyStaff           = lazy(() => import('./pages/accounts/my-staff'));
const AccountCustomFields      = lazy(() => import('./pages/accounts/custom-fields'));
const AccountCustomValues      = lazy(() => import('./pages/accounts/custom-values'));
const AccountPrivateIntegrations = lazy(() => import('./pages/accounts/private-integrations'));
const AccountTags              = lazy(() => import('./pages/accounts/tags'));
const AccountAuditLogs         = lazy(() => import('./pages/accounts/audit-logs'));
const AccountMembersPage       = lazy(() => import('./pages/accounts/members-page'));

// ─── Lazy imports: NEW pages (Phase 0) ────────────────────────────────────────
const AccountOpportunities     = lazy(() => import('./pages/accounts/opportunities'));
const AccountFunnels           = lazy(() => import('./pages/accounts/funnels'));
const AccountCourses           = lazy(() => import('./pages/accounts/courses'));
const AccountCommunities       = lazy(() => import('./pages/accounts/communities'));
const AccountSurveys           = lazy(() => import('./pages/accounts/surveys'));

// ─── Loading fallback ─────────────────────────────────────────────────────────
function PageLoader() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

// ─── Account route wrapper helper ─────────────────────────────────────────────
// Keeps each route DRY — wraps with auth guard + layout + suspense
function AccountRoute({
  params,
  children,
}: {
  params: { id: string };
  children: ReactNode;
}) {
  const accountId = parseInt(params.id, 10);
  return (
    <RequireAccountAccess accountId={accountId}>
      <AccountLayout accountId={accountId}>
        <Suspense fallback={<PageLoader />}>
          {children}
        </Suspense>
      </AccountLayout>
    </RequireAccountAccess>
  );
}

// ─── Account Routes Block ─────────────────────────────────────────────────────
// Paste this block inside your top-level <Switch> in App.tsx

export function AccountRoutes() {
  return (
    <>
      {/* ── Dashboard ── */}
      <Route path="/accounts/:id">
        {(params) => (
          <AccountRoute params={params}>
            <AccountDashboard accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      {/* ── Contacts ── */}
      <Route path="/accounts/:id/contacts">
        {(params) => (
          <AccountRoute params={params}>
            <AccountContacts accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      <Route path="/accounts/:id/contacts/:contactId">
        {(params) => (
          <AccountRoute params={params}>
            <ContactDetailPage
              accountId={parseInt(params.id, 10)}
              contactId={parseInt(params.contactId, 10)}
            />
          </AccountRoute>
        )}
      </Route>

      {/* ── Pipeline ── */}
      <Route path="/accounts/:id/pipeline">
        {(params) => (
          <AccountRoute params={params}>
            <AccountPipeline accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      {/* ── Opportunities (NEW — Phase 0) ── */}
      <Route path="/accounts/:id/opportunities">
        {(params) => (
          <AccountRoute params={params}>
            <AccountOpportunities accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      {/* ── Inbox ── */}
      <Route path="/accounts/:id/inbox">
        {(params) => (
          <AccountRoute params={params}>
            <AccountInbox accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      {/* ── Flows ── */}
      <Route path="/accounts/:id/flows">
        {(params) => (
          <AccountRoute params={params}>
            <AccountFlows accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      <Route path="/accounts/:id/flows/:flowId/builder">
        {(params) => (
          <AccountRoute params={params}>
            <AccountFlowBuilder
              accountId={parseInt(params.id, 10)}
              flowId={parseInt(params.flowId, 10)}
            />
          </AccountRoute>
        )}
      </Route>

      {/* ── Calendar ── */}
      <Route path="/accounts/:id/calendar">
        {(params) => (
          <AccountRoute params={params}>
            <AccountCalendar accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      {/* ── Reviews / Reputation ── */}
      <Route path="/accounts/:id/reviews">
        {(params) => (
          <AccountRoute params={params}>
            <AccountReviews accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      {/* ── Reports ── */}
      <Route path="/accounts/:id/reports">
        {(params) => (
          <AccountRoute params={params}>
            <AccountReports accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      {/* ── Pulse AI ── */}
      <Route path="/accounts/:id/pulse">
        {(params) => (
          <AccountRoute params={params}>
            <AccountPulse accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      {/* ── Memberships ── */}
      <Route path="/accounts/:id/memberships">
        {(params) => (
          <AccountRoute params={params}>
            <AccountMemberships accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      {/* ── Funnels (NEW — Phase 0) ── */}
      <Route path="/accounts/:id/funnels">
        {(params) => (
          <AccountRoute params={params}>
            <AccountFunnels accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      {/* ── Surveys (NEW — Phase 0) ── */}
      <Route path="/accounts/:id/surveys">
        {(params) => (
          <AccountRoute params={params}>
            <AccountSurveys accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      {/* ── Courses (NEW — Phase 0) ── */}
      <Route path="/accounts/:id/courses">
        {(params) => (
          <AccountRoute params={params}>
            <AccountCourses accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      {/* ── Communities (NEW — Phase 0) ── */}
      <Route path="/accounts/:id/communities">
        {(params) => (
          <AccountRoute params={params}>
            <AccountCommunities accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      {/* ── Social Planner ── */}
      <Route path="/accounts/:id/social-planner">
        {(params) => (
          <AccountRoute params={params}>
            <AccountSocialPlanner accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      {/* ── Email Templates ── */}
      <Route path="/accounts/:id/email-templates">
        {(params) => (
          <AccountRoute params={params}>
            <AccountEmailTemplates accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      <Route path="/accounts/:id/email-templates/:templateId/edit">
        {(params) => (
          <AccountRoute params={params}>
            <EmailBuilder
              accountId={parseInt(params.id, 10)}
              templateId={parseInt(params.templateId, 10)}
            />
          </AccountRoute>
        )}
      </Route>

      {/* ── Forms ── */}
      <Route path="/accounts/:id/forms">
        {(params) => (
          <AccountRoute params={params}>
            <AccountForms accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      <Route path="/accounts/:id/forms/:formId/edit">
        {(params) => (
          <AccountRoute params={params}>
            <FormBuilder
              accountId={parseInt(params.id, 10)}
              formId={parseInt(params.formId, 10)}
            />
          </AccountRoute>
        )}
      </Route>

      {/* ── Integrations ── */}
      <Route path="/accounts/:id/integrations">
        {(params) => (
          <AccountRoute params={params}>
            <AccountIntegrations accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      {/* ── Settings ── */}
      <Route path="/accounts/:id/settings/business-profile">
        {(params) => (
          <AccountRoute params={params}>
            <AccountSettings accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      <Route path="/accounts/:id/settings/calendar">
        {(params) => (
          <AccountRoute params={params}>
            <CalendarSettingsPage accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      <Route path="/accounts/:id/settings/members">
        {(params) => (
          <AccountRoute params={params}>
            <AccountMembersPage accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      {/* ── Sub-settings accessible from settings sidebar ── */}
      <Route path="/accounts/:id/my-staff">
        {(params) => (
          <AccountRoute params={params}>
            <AccountMyStaff accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      <Route path="/accounts/:id/custom-fields">
        {(params) => (
          <AccountRoute params={params}>
            <AccountCustomFields accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      <Route path="/accounts/:id/custom-values">
        {(params) => (
          <AccountRoute params={params}>
            <AccountCustomValues accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      <Route path="/accounts/:id/private-integrations">
        {(params) => (
          <AccountRoute params={params}>
            <AccountPrivateIntegrations accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      <Route path="/accounts/:id/tags">
        {(params) => (
          <AccountRoute params={params}>
            <AccountTags accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>

      <Route path="/accounts/:id/audit-logs">
        {(params) => (
          <AccountRoute params={params}>
            <AccountAuditLogs accountId={parseInt(params.id, 10)} />
          </AccountRoute>
        )}
      </Route>
    </>
  );
}
