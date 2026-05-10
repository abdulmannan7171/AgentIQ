/**
 * CrmProductRouter — CRM product home.
 *
 * The entry point for the CRM product after the user selects it from the
 * ProductDashboard (/products).  Shows the user's agencies (or accounts) as
 * a picker so they can choose where to work.  Clicking an agency navigates
 * into the existing agency/account experience at /products/crm/agency/:id/dashboard.
 *
 * This component intentionally does NOT auto-redirect; the product layer
 * must remain visible so the user always knows they are "inside CRM".
 */

import { useState, useEffect, useCallback } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/lib/auth/AuthProvider";
import { apiFetch } from "@/lib/api";
import {
  Building2,
  ChevronRight,
  Loader2,
  ArrowLeft,
  Box,
  Package,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { UserMenu } from "@/components/layout/user-menu";
import type { AgencyInfo } from "@/contexts/agency-context";

// ── Types ─────────────────────────────────────────────────────────────────────

interface AgencyWithRole extends AgencyInfo {
  role: string;
}

interface AccountInfo {
  id: number;
  name: string;
  niche: string;
  status: string;
  agencyId: number;
}

// ── Agency card ───────────────────────────────────────────────────────────────

function AgencyCard({
  agency,
  onOpen,
  href,
}: {
  agency: AgencyWithRole;
  onOpen: () => void;
  href: string;
}) {
  const initials = agency.ownerName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <button
      onClick={onOpen}
      className="group relative flex flex-col gap-4 rounded-xl border border-border bg-card p-6 text-left transition-all hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {/* Accent bar */}
      <div className="absolute inset-x-0 top-0 h-0.5 rounded-t-xl bg-blue-500 opacity-70 transition-opacity group-hover:opacity-100" />

      <div className="flex items-start gap-4">
        {/* Avatar */}
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white text-sm font-bold shadow-sm shrink-0">
          {initials}
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-foreground leading-tight">
            {agency.name}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground capitalize">
            {agency.plan} plan
          </p>
        </div>

        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-medium capitalize shrink-0">
          {agency.role}
        </span>
      </div>

      {/* CTA */}
      <div className="mt-auto flex items-center justify-between gap-3 pt-3 border-t border-border text-xs font-semibold text-blue-600">
        <span>Open Agency</span>
        <span className="truncate text-[10px] text-muted-foreground">{href}</span>
        <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
      </div>
    </button>
  );
}

// ── Account card (for users with no agency memberships) ───────────────────────

function AccountCard({
  account,
  onOpen,
}: {
  account: AccountInfo;
  onOpen: () => void;
}) {
  return (
    <button
      onClick={onOpen}
      className="group relative flex flex-col gap-4 rounded-xl border border-border bg-card p-6 text-left transition-all hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="absolute inset-x-0 top-0 h-0.5 rounded-t-xl bg-blue-500 opacity-70 transition-opacity group-hover:opacity-100" />

      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gray-100 shrink-0">
          <Box size={20} className="text-gray-400" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-foreground leading-tight">
            {account.name}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground capitalize">
            {account.niche?.replace(/_/g, " ")}
          </p>
        </div>
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 pt-3 border-t border-border text-xs font-semibold text-blue-600">
        <span>Open Account</span>
        <span className="truncate text-[10px] text-muted-foreground">/accounts/{account.id}</span>
        <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
      </div>
    </button>
  );
}

// ── CRM product home ──────────────────────────────────────────────────────────

export function CrmProductRouter() {
  const {
    agencies: agencyMemberships,
    accounts: accountMemberships,
    isSuperAdmin,
  } = useAuth();
  const [, navigate] = useLocation();

  const [agencies, setAgencies] = useState<AgencyWithRole[]>([]);
  const [accounts, setAccounts] = useState<AccountInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const hasAgencies = agencyMemberships.length > 0;
  const hasAccounts = accountMemberships.length > 0;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (isSuperAdmin) {
        // Superadmins have no membership rows — fetch all agencies directly.
        const all = await apiFetch<AgencyInfo[]>("/admin/agencies");
        setAgencies(all.map((a) => ({ ...a, role: "superadmin" })));
      } else if (hasAgencies) {
        const results = await Promise.all(
          agencyMemberships.map(async (m) => {
            const info = await apiFetch<AgencyInfo>(`/admin/agencies/${m.agencyId}`);
            return { ...info, role: m.role };
          }),
        );
        setAgencies(results);
      } else if (hasAccounts) {
        const results = await Promise.all(
          accountMemberships.map((m) =>
            apiFetch<AccountInfo>(`/accounts/${m.accountId}`),
          ),
        );
        setAccounts(results);
      }
    } catch (e) {
      setError((e as Error).message ?? "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, agencyMemberships, accountMemberships, hasAgencies, hasAccounts]);

  useEffect(() => {
    if (!isSuperAdmin && !hasAgencies && !hasAccounts) {
      setLoading(false);
      return;
    }
    load();
  }, [load, isSuperAdmin, hasAgencies, hasAccounts]);

  const visibleAgencies = agencies.filter((agency) =>
    !search ||
    agency.name.toLowerCase().includes(search.toLowerCase()) ||
    agency.ownerName.toLowerCase().includes(search.toLowerCase()) ||
    agency.ownerEmail.toLowerCase().includes(search.toLowerCase())
  );
  const visibleAccounts = accounts.filter((account) =>
    !search ||
    account.name.toLowerCase().includes(search.toLowerCase()) ||
    account.niche.toLowerCase().includes(search.toLowerCase())
  );
  const isEmpty = !loading && visibleAgencies.length === 0 && visibleAccounts.length === 0;

  return (
    <div className="min-h-screen bg-background">
      {/* ── Header ── */}
      <header className="sticky top-0 z-10 border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          {/* Breadcrumb: Products → CRM */}
          <div className="flex items-center gap-3">
            <Link
              href="/products"
              className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft size={14} />
              <span>Products</span>
            </Link>
            <span className="text-muted-foreground/30">/</span>
            <div className="flex items-center gap-2">
              <div className="h-5 w-5 rounded bg-blue-600 flex items-center justify-center">
                <Package size={11} className="text-white" />
              </div>
              <span className="text-sm font-semibold text-foreground">CRM</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate("/products")} className="gap-1.5 text-muted-foreground">
              <ArrowLeft size={14} />
              Products
            </Button>
            <UserMenu avatarColor="bg-blue-600" />
          </div>
        </div>
      </header>

      {/* ── Page ── */}
      <main className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-8 rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground">
                {hasAgencies ? "Your Agencies" : "Your Accounts"}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {hasAgencies
                  ? "Select an agency to open its CRM dashboard."
                  : "Select an account to get started."}
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search agencies or accounts"
                className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground gap-2">
            <Loader2 size={18} className="animate-spin" />
            <span className="text-sm">Loading…</span>
          </div>
        ) : error ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
            <p className="text-sm text-destructive">{error}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={load}>
              Retry
            </Button>
          </div>
        ) : isEmpty ? (
          <div className="rounded-xl border border-border bg-card p-12 text-center">
            <Building2
              size={32}
              className="mx-auto mb-4 text-muted-foreground/40"
            />
            <p className="text-sm font-medium text-foreground">
              No access yet
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Contact your administrator to get access to an agency or account.
            </p>
            {isSuperAdmin && (
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => navigate("/admin/agencies")}
              >
                Manage Agencies
              </Button>
            )}
          </div>
        ) : visibleAgencies.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleAgencies.map((agency) => (
              <AgencyCard
                key={agency.id}
                agency={agency}
                href={`/products/crm/agency/${agency.id}/dashboard`}
                onOpen={() => navigate(`/products/crm/agency/${agency.id}/dashboard`)}
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleAccounts.map((account) => (
              <AccountCard
                key={account.id}
                account={account}
                onOpen={() => navigate(`/accounts/${account.id}`)}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
