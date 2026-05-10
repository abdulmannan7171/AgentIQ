/**
 * SelectAccountPage — shown when a user has access to multiple accounts.
 *
 * Fetches full account details for every accountId in the user's auth state,
 * groups them by agency, and lets the user pick which account to enter.
 * Navigates to /accounts/:id on selection.
 */

import { useEffect, useState, useCallback } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/auth/AuthProvider";
import { apiFetch } from "@/lib/api";
import { Building2, Box, ChevronRight, Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// ── Types ─────────────────────────────────────────────────────────────────────

interface AccountDetail {
  id: number;
  name: string;
  niche: string;
  status: string;
  agencyId: number | null;
}

interface AgencyDetail {
  id: number;
  name: string;
  plan: string;
}

interface GroupedAccounts {
  agencyId: number | null;
  agencyName: string;
  agencyPlan: string;
  accounts: (AccountDetail & { role: string })[];
}

// ── Account card ──────────────────────────────────────────────────────────────

function AccountCard({
  account,
  onOpen,
}: {
  account: AccountDetail & { role: string };
  onOpen: () => void;
}) {
  const initials = account.name.slice(0, 2).toUpperCase();

  return (
    <button
      onClick={onOpen}
      className="group relative flex items-center gap-4 rounded-xl border border-border bg-card p-4 text-left transition-all hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring w-full"
    >
      <div className="absolute inset-x-0 top-0 h-0.5 rounded-t-xl bg-violet-500 opacity-60 transition-opacity group-hover:opacity-100" />

      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-600 text-white text-sm font-bold shadow-sm shrink-0">
        {initials}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-foreground leading-tight truncate">
            {account.name}
          </h3>
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200 font-medium capitalize shrink-0">
            {account.role}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground capitalize">
          {account.niche?.replace(/_/g, " ")}
        </p>
      </div>

      <ChevronRight className="w-4 h-4 text-muted-foreground/40 shrink-0 transition-transform group-hover:translate-x-1 group-hover:text-violet-500" />
    </button>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function SelectAccountPage() {
  const { accounts: accountMemberships, user, logout } = useAuth();
  const [, navigate] = useLocation();

  const [groups, setGroups] = useState<GroupedAccounts[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Fetch all account details in parallel
      const accountDetails = await Promise.all(
        accountMemberships.map((m) =>
          apiFetch<AccountDetail>(`/accounts/${m.accountId}`).then((a) => ({
            ...a,
            role: m.role,
          })),
        ),
      );

      // Collect unique agencyIds
      const agencyIds = [...new Set(accountDetails.map((a) => a.agencyId).filter((id): id is number => id !== null))];

      // Fetch agency details in parallel
      const agencyMap = new Map<number, AgencyDetail>();
      await Promise.all(
        agencyIds.map(async (agencyId) => {
          try {
            const agency = await apiFetch<AgencyDetail>(`/admin/agencies/${agencyId}`);
            agencyMap.set(agencyId, agency);
          } catch {
            agencyMap.set(agencyId, { id: agencyId, name: `Agency ${agencyId}`, plan: "" });
          }
        }),
      );

      // Group accounts by agencyId
      const groupMap = new Map<number | null, GroupedAccounts>();
      for (const account of accountDetails) {
        const key = account.agencyId;
        if (!groupMap.has(key)) {
          const agency = key !== null ? agencyMap.get(key) : undefined;
          groupMap.set(key, {
            agencyId: key,
            agencyName: agency?.name ?? "Unassigned",
            agencyPlan: agency?.plan ?? "",
            accounts: [],
          });
        }
        groupMap.get(key)!.accounts.push(account);
      }

      // Sort groups: named agencies first, unassigned last
      const sorted = [...groupMap.values()].sort((a, b) => {
        if (a.agencyId === null) return 1;
        if (b.agencyId === null) return -1;
        return a.agencyName.localeCompare(b.agencyName);
      });

      setGroups(sorted);
    } catch (e) {
      setError((e as Error).message ?? "Failed to load accounts");
    } finally {
      setLoading(false);
    }
  }, [accountMemberships]);

  useEffect(() => {
    if (accountMemberships.length === 0) {
      setLoading(false);
      return;
    }
    load();
  }, [load, accountMemberships.length]);

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  const totalAccounts = groups.reduce((sum, g) => sum + g.accounts.length, 0);
  const multipleAgencies = groups.filter((g) => g.agencyId !== null).length > 1;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-violet-600 flex items-center justify-center">
              <Box size={14} className="text-white" />
            </div>
            <span className="text-sm font-bold text-foreground">AgentIQ</span>
          </div>
          <div className="flex items-center gap-4">
            {user && (
              <span className="hidden sm:block text-sm text-muted-foreground">
                {user.firstName} {user.lastName}
              </span>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              className="gap-1.5 text-muted-foreground"
            >
              <LogOut size={14} />
              Sign out
            </Button>
          </div>
        </div>
      </header>

      {/* Page */}
      <main className="mx-auto max-w-3xl px-6 py-12">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-foreground">Choose an Account</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {totalAccounts > 0
              ? `You have access to ${totalAccounts} account${totalAccounts !== 1 ? "s" : ""}. Select one to continue.`
              : "Select an account to get started."}
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground gap-2">
            <Loader2 size={18} className="animate-spin" />
            <span className="text-sm">Loading accounts…</span>
          </div>
        ) : error ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
            <p className="text-sm text-destructive">{error}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={load}>
              Retry
            </Button>
          </div>
        ) : groups.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-12 text-center">
            <Building2 size={32} className="mx-auto mb-4 text-muted-foreground/40" />
            <p className="text-sm font-medium text-foreground">No accounts found</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Contact your administrator to get access to an account.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {groups.map((group) => (
              <section key={group.agencyId ?? "unassigned"}>
                {/* Agency header — only shown when spanning multiple agencies */}
                {multipleAgencies && (
                  <div className="flex items-center gap-3 mb-3">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white text-[11px] font-bold shrink-0">
                      {group.agencyName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <span className="text-sm font-semibold text-foreground">
                        {group.agencyName}
                      </span>
                      {group.agencyPlan && (
                        <span className={cn("ml-2 text-[10px] px-1.5 py-0.5 rounded-full font-medium capitalize", "bg-blue-50 text-blue-700 border border-blue-200")}>
                          {group.agencyPlan}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  {group.accounts.map((account) => (
                    <AccountCard
                      key={account.id}
                      account={account}
                      onOpen={() => navigate(`/accounts/${account.id}`)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
