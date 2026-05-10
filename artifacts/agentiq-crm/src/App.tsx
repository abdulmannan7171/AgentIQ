import { Switch, Route, Router as WouterRouter, Redirect, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { OAuthCallback } from "@/pages/oauth-callback";
import { BookPage } from "@/pages/book";
import { PublicFormPage } from "@/pages/public-form";
import { AuthProvider, useAuth } from "@/lib/auth/AuthProvider";
import { ThemeProvider } from "@/lib/theme/ThemeProvider";
import { LoginPage } from "@/pages/auth/LoginPage";
import { RegisterPage } from "@/pages/auth/RegisterPage";
import { ForgotPasswordPage } from "@/pages/auth/ForgotPasswordPage";
import { ResetPasswordPage } from "@/pages/auth/ResetPasswordPage";
import { ForceChangePasswordPage } from "@/pages/auth/ForceChangePasswordPage";
import { SelectAccountPage } from "@/pages/select-account";

// Product layer
import { ProductDashboard } from "@/pages/products/ProductDashboard";
import { ProductRouter } from "@/products/ProductRouter";
import { RequireProductAccess } from "@/products/RequireProductAccess";

// Nexus — Open Documentation Portal
import { NexusLayout } from "@/components/layout/nexus-layout";
import { NexusHome } from "@/pages/nexus/index";
import { NexusDocPage } from "@/pages/nexus/doc-page";
import { AgentGuidePage } from "@/pages/nexus/agent-guide";

// Layouts
import { AgencyLayout } from "@/components/layout/agency-layout";
import { AccountLayout } from "@/components/layout/account-layout";
import { AdminLayout } from "@/components/layout/admin-layout";
import { AgencyProvider } from "@/contexts/agency-context";

// Admin Pages
import { AdminOverview } from "@/pages/admin/index";
import { AdminAgencies } from "@/pages/admin/agencies";
import { AdminAgencyManagement } from "@/pages/admin/agency-management";
import { AdminMembersPage } from "@/pages/admin/members";
import { AdminUserDetailPage } from "@/pages/admin/user-detail";
import { CreateUserPage } from "@/pages/admin/create-user";
import { AdminProducts } from "@/pages/admin/products";
import { AdminProductDetail } from "@/pages/admin/product-detail";
import { CreateProductPage } from "@/pages/admin/create-product";

// Agency Pages
import { AgencyLaunchpad } from "@/pages/agency/launchpad";
import { AgencyDashboard } from "@/pages/agency/dashboard";
import { AgencyAccounts } from "@/pages/agency/accounts";
import { ManageAccountsList } from "@/pages/agency/manage-accounts";
import { CreateAccount } from "@/pages/agency/create-account";
import { AccountDetail as AgencyAccountDetail } from "@/pages/agency/account-detail";
import { AgencyProducts } from "@/pages/agency/products";
import { AgencyUsage } from "@/pages/agency/usage";
import { AgencyPermissions } from "@/pages/agency/permissions";
import { AgencyWhiteLabel } from "@/pages/agency/white-label";
import { AgencyBilling } from "@/pages/agency/billing";
import { AgencyProspecting } from "@/pages/agency/prospecting";
import { AgencyProfile } from "@/pages/agency/profile";
import { AgencyCompany } from "@/pages/agency/company";
import { AgencyStripe } from "@/pages/agency/stripe";
import { AgencyMembersPage } from "@/pages/agency/members";
import { AgencyAuditLogs } from "@/pages/agency/audit-logs";
import { AgencyAuthorization } from "@/pages/agency/authorization";

// Account Pages — missing pages
import { AccountOpportunities } from "@/pages/account/opportunities";
import { AccountFunnels } from "@/pages/account/funnels";
import { AccountCourses } from "@/pages/account/courses";
import { AccountCommunities } from "@/pages/account/communities";
import { AccountSurveys } from "@/pages/account/surveys";
import { AccountPayments } from "@/pages/account/payments";
import { AccountVoiceAI } from "@/pages/account/voice-ai";
import { AccountConversationAI } from "@/pages/account/conversation-ai";
import { AccountSmartLists } from "@/pages/account/smart-lists";

// Account Pages
import { AccountDashboard } from "@/pages/account/dashboard";
import { AccountPipeline } from "@/pages/account/pipeline";
import { AccountContacts } from "@/pages/account/contacts";
import { ContactDetailPage } from "@/pages/account/contact-detail";
import { AccountInbox } from "@/pages/account/inbox";
import { AccountFlows } from "@/pages/account/flows";
import { AccountFlowBuilder } from "@/pages/account/flow-builder";
import { AccountCalendar } from "@/pages/account/calendar";
import { AccountReviews } from "@/pages/account/reviews";
import { AccountReports } from "@/pages/account/reports";
import { AccountPulse } from "@/pages/account/pulse";
import { AccountMemberships } from "@/pages/account/memberships";
import { AccountIntegrations } from "@/pages/account/integrations";
import { AccountSocialPlanner } from "@/pages/account/social-planner";
import { AccountEmailTemplates } from "@/pages/account/email-templates";
import { EmailBuilder } from "@/pages/account/email-builder";
import { AccountForms } from "@/pages/account/forms";
import { FormBuilder } from "@/pages/account/form-builder";
import { AccountSettings } from "@/pages/account/settings";
import { CalendarSettingsPage } from "@/pages/account/calendar-settings";
import { AccountMyStaff } from "@/pages/account/my-staff";
import { AccountCustomFields } from "@/pages/account/custom-fields";
import { AccountCustomValues } from "@/pages/account/custom-values";
import { AccountPrivateIntegrations } from "@/pages/account/private-integrations";
import { AccountTags } from "@/pages/account/tags";
import { AccountAuditLogs } from "@/pages/account/audit-logs";
import { AccountMembersPage } from "@/pages/account/members-page";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

/**
 * ProtectedRoute — redirects to /login if not authenticated.
 * Shows a blank screen while the auth state is still loading.
 */
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated) return <Redirect to="/login" />;
  return <>{children}</>;
}

function RequireSuperAdmin({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, isSuperAdmin } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated) return <Redirect to="/login" />;
  if (!isSuperAdmin) return <Redirect to="/products" />;
  return <>{children}</>;
}

function RequireAgencyAccess({ agencyId, children }: { agencyId: number; children: React.ReactNode }) {
  const { isAuthenticated, isLoading, isSuperAdmin, agencies } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated) return <Redirect to="/login" />;
  const isMember = agencies.some((m) => m.agencyId === agencyId);
  if (!isSuperAdmin && !isMember) return <Redirect to="/products" />;
  return <>{children}</>;
}

function RequireAccountAccess({ accountId, children }: { accountId: number; children: React.ReactNode }) {
  const { isAuthenticated, isLoading, isSuperAdmin, accounts, agencies } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated) return <Redirect to="/login" />;
  const isAccountMember = accounts.some((m) => m.accountId === accountId);
  const isAgencyAdmin = agencies.some((m) => ["owner", "admin"].includes(m.role));
  if (!isSuperAdmin && !isAccountMember && !isAgencyAdmin) return <Redirect to="/products" />;
  return <>{children}</>;
}

/**
 * SmartHomeRedirect — root "/" redirects based on the user's memberships.
 *
 * superadmin              → /admin/agencies
 * 1 agency membership     → /agency/:id/dashboard
 * >1 agency memberships   → /products/crm  (agency picker)
 * 1 account membership    → /accounts/:id
 * >1 account memberships  → /select-account  (account picker)
 * no memberships          → /products
 */
function SmartHomeRedirect() {
  const { isAuthenticated, isSuperAdmin, agencies, accounts } = useAuth();

  if (!isAuthenticated) return <Redirect to="/login" />;
  if (isSuperAdmin) return <Redirect to="/admin/manage-agencies" />;

  if (agencies.length === 1) return <Redirect to={`/agency/${agencies[0].agencyId}/dashboard`} />;
  if (agencies.length > 1) return <Redirect to="/products/crm" />;

  if (accounts.length === 1) return <Redirect to={`/accounts/${accounts[0].accountId}`} />;
  if (accounts.length > 1) return <Redirect to="/select-account" />;

  return <Redirect to="/products" />;
}

function Router() {
  return (
    <Switch>
      {/* Public routes — no auth required */}
      <Route path="/login"><LoginPage /></Route>
      <Route path="/register"><RegisterPage /></Route>
      <Route path="/forgot-password"><ForgotPasswordPage /></Route>
      <Route path="/reset-password"><ResetPasswordPage /></Route>
      <Route path="/book/:slug"><BookPage /></Route>
      <Route path="/forms/:formId"><PublicFormPage /></Route>
      <Route path="/oauth-callback"><OAuthCallback /></Route>
      {/* Nexus — Open Documentation Portal (public, no auth) */}
      <Route path="/nexus"><NexusLayout><NexusHome /></NexusLayout></Route>
      <Route path="/nexus/agent-guide"><NexusLayout><AgentGuidePage /></NexusLayout></Route>
      <Route path="/nexus/:slug">
        {params => <NexusLayout><NexusDocPage slug={params.slug} /></NexusLayout>}
      </Route>
      {/* Force-change password — requires auth but gates the app */}
      <Route path="/change-password">
        <ProtectedRoute><ForceChangePasswordPage /></ProtectedRoute>
      </Route>
      {/* Protected routes */}
      {/* Admin Portal — superadmin only */}
      <Route path="/admin">
        <RequireSuperAdmin><AdminLayout><AdminOverview /></AdminLayout></RequireSuperAdmin>
      </Route>
      <Route path="/admin/manage-agencies/:agencyId">
        {params => <RequireSuperAdmin><AdminLayout><AdminAgencyManagement agencyId={parseInt(params.agencyId)} /></AdminLayout></RequireSuperAdmin>}
      </Route>
      <Route path="/admin/manage-agencies">
        <RequireSuperAdmin><AdminLayout><AdminAgencies /></AdminLayout></RequireSuperAdmin>
      </Route>
      <Route path="/admin/manage-products/new">
        <RequireSuperAdmin><AdminLayout><CreateProductPage /></AdminLayout></RequireSuperAdmin>
      </Route>
      <Route path="/admin/manage-products/:productId">
        {params => <RequireSuperAdmin><AdminLayout><AdminProductDetail productId={parseInt(params.productId)} /></AdminLayout></RequireSuperAdmin>}
      </Route>
      <Route path="/admin/manage-products">
        <RequireSuperAdmin><AdminLayout><AdminProducts /></AdminLayout></RequireSuperAdmin>
      </Route>
      <Route path="/admin/settings/members">
        <RequireSuperAdmin><AdminLayout><AdminMembersPage /></AdminLayout></RequireSuperAdmin>
      </Route>
      <Route path="/admin/users/new">
        <RequireSuperAdmin><AdminLayout><CreateUserPage /></AdminLayout></RequireSuperAdmin>
      </Route>
      <Route path="/admin/users/:userId">
        {params => <RequireSuperAdmin><AdminLayout><AdminUserDetailPage userId={parseInt(params.userId)} /></AdminLayout></RequireSuperAdmin>}
      </Route>
      <Route path="/admin/settings">
        <RequireSuperAdmin><AdminLayout><AdminMembersPage /></AdminLayout></RequireSuperAdmin>
      </Route>
      {/* Backward-compat redirects */}
      <Route path="/admin/agencies">
        <Redirect to="/admin/manage-agencies" />
      </Route>
      <Route path="/admin/products">
        <Redirect to="/admin/manage-products" />
      </Route>

      {/* Account picker — for users with multiple account memberships */}
      <Route path="/select-account">
        <ProtectedRoute><SelectAccountPage /></ProtectedRoute>
      </Route>

      {/* Agency — per-agency routes */}
      <Route path="/products/crm/agency/:agencyId/dashboard">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyDashboard /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/dashboard">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyDashboard /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/manage-accounts/create">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><CreateAccount /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/manage-accounts/:accountId">
        {params => { const id = parseInt(params.agencyId); const acctId = parseInt(params.accountId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyAccountDetail accountId={acctId} /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/manage-accounts">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><ManageAccountsList /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/accounts">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyAccounts /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/prospecting">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyProspecting /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/white-label">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyWhiteLabel /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/billing">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyBilling /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/profile">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyProfile /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/company">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyCompany /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/stripe">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyStripe /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/audit-logs">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyAuditLogs /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/authorization">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyAuthorization /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/settings">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyCompany /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/settings/members">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyMembersPage agencyId={id} /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/settings/products">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyProducts /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/settings/usage">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyUsage /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/settings/permissions">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyPermissions /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      <Route path="/agency/:agencyId/launchpad">
        {params => { const id = parseInt(params.agencyId); return <RequireAgencyAccess agencyId={id}><AgencyProvider agencyId={id}><AgencyLayout agencyId={id}><AgencyLaunchpad /></AgencyLayout></AgencyProvider></RequireAgencyAccess>; }}
      </Route>
      {/* ── Product layer ────────────────────────────────────────────────── */}
      {/* Product selector dashboard */}
      <Route path="/products">
        <ProtectedRoute><ProductDashboard /></ProtectedRoute>
      </Route>
      {/* Generic product routing — manifest-driven, no per-product routes needed */}
      <Route path="/products/:productSlug" nest>
        {(params: { productSlug: string }) => (
          <ProtectedRoute>
            <RequireProductAccess productSlug={params.productSlug}>
              <ProductRouter productSlug={params.productSlug} />
            </RequireProductAccess>
          </ProtectedRoute>
        )}
      </Route>

      {/* Root — smart redirect based on user role */}
      <Route path="/">
        <SmartHomeRedirect />
      </Route>

      {/* Account Routes */}
      <Route path="/accounts/:id">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountDashboard accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/pipeline">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountPipeline accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/contacts/:contactId">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)} fullBleed><ContactDetailPage accountId={parseInt(params.id)} contactId={parseInt(params.contactId)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/contacts">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountContacts accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/inbox">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountInbox accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/flows">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountFlows accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/flows/:flowId/builder">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountFlowBuilder accountId={parseInt(params.id)} flowId={parseInt(params.flowId)} /></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/calendar">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountCalendar accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/reviews">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountReviews accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/reports">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountReports accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/pulse">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountPulse accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/memberships">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountMemberships accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/integrations">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountIntegrations accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/social">
        {params => <Redirect to={`/accounts/${params.id}/social-planner`} />}
      </Route>
      <Route path="/accounts/:id/social-planner">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountSocialPlanner accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/email-templates/:templateId/edit">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><EmailBuilder accountId={parseInt(params.id)} templateId={parseInt(params.templateId)} /></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/email-templates">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountEmailTemplates accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/forms/:formId/edit">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><FormBuilder accountId={parseInt(params.id)} formId={parseInt(params.formId)} /></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/forms">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountForms accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/sites">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountForms accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/opportunities">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountOpportunities accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/funnels">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountFunnels accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/courses">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountCourses accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/communities">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountCommunities accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/surveys">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountSurveys accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/settings/business-profile">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountSettings accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/settings/calendar">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><CalendarSettingsPage accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/settings">
        {params => <Redirect to={`/accounts/${params.id}/settings/business-profile`} />}
      </Route>
      <Route path="/accounts/:id/my-staff">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountMyStaff accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/custom-fields">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountCustomFields accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/custom-values">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountCustomValues accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/private-integrations">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountPrivateIntegrations accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/tags">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountTags accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/audit-logs">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountAuditLogs accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/settings/members">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountMembersPage accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/payments">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)} fullBleed><AccountPayments accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/voice-ai">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)} fullBleed><AccountVoiceAI accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/conversation-ai">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)} fullBleed><AccountConversationAI accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>
      <Route path="/accounts/:id/smart-lists">
        {params => <RequireAccountAccess accountId={parseInt(params.id)}><AccountLayout accountId={parseInt(params.id)}><AccountSmartLists accountId={parseInt(params.id)} /></AccountLayout></RequireAccountAccess>}
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Router />
            </WouterRouter>
            <Toaster />
            <ToastContainer position="top-right" autoClose={4000} hideProgressBar={false} newestOnTop closeOnClick pauseOnHover theme="colored" />
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
