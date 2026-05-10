import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity, Building2, TrendingUp, Zap, MessageSquare, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { Link, useLocation } from "wouter";
import { useAgency } from "@/contexts/agency-context";
import { apiFetch } from "@/lib/api";

interface AgencyStats {
  totalAccounts: number;
  activeAccounts: number;
  totalMrr: number;
  totalLeadsToday: number;
  totalLeadsHandledByAi: number;
  homeServicesCount: number;
  medSpaCount: number;
}

interface Account {
  id: number;
  name: string;
  niche: string;
  mrr: number;
  leadsThisMonth: number;
  aiHandledPercent: number;
  status: string;
  agencyId: number | null;
}

interface PulseEvent {
  id: number;
  accountName: string;
  description: string;
  timestamp: string;
  outcome?: string;
}

export function AgencyDashboard() {
  const { agencyId, agency } = useAgency();
  const [, navigate] = useLocation();
  const [stats, setStats] = useState<AgencyStats | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [pulseEvents, setPulseEvents] = useState<PulseEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!agencyId) return;
    setLoading(true);
    Promise.all([
      apiFetch<Account[]>(`/accounts?agencyId=${agencyId}`),
      apiFetch<PulseEvent[]>(`/agency/${agencyId}/pulse-activity`),
    ]).then(([accts, pulse]) => {
      setAccounts(accts);
      setPulseEvents(pulse);
      // Compute stats from filtered accounts
      const totalMrr = accts.reduce((s, a) => s + (a.mrr ?? 0), 0);
      const totalLeads = accts.reduce((s, a) => s + (a.leadsThisMonth ?? 0), 0);
      const totalAiHandled = accts.reduce((s, a) => s + Math.round((a.leadsThisMonth ?? 0) * (a.aiHandledPercent ?? 0) / 100), 0);
      setStats({
        totalAccounts: accts.length,
        activeAccounts: accts.filter(a => a.status === "active").length,
        totalMrr,
        totalLeadsToday: Math.round(totalLeads / 30),
        totalLeadsHandledByAi: Math.round(totalAiHandled / 30),
        homeServicesCount: accts.filter(a => a.niche === "home_services").length,
        medSpaCount: accts.filter(a => a.niche === "med_spa").length,
      });
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [agencyId]);

  if (loading) {
    return <div className="p-8 space-y-6 animate-pulse">
      <div className="h-8 w-64 bg-muted rounded"></div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {[...Array(4)].map((_, i) => <div key={i} className="h-32 bg-muted rounded-xl"></div>)}
      </div>
    </div>;
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{agency?.name ?? "Agency"} — Mission Control</h1>
          <p className="text-muted-foreground mt-1">Overview of your client portfolio and AI performance.</p>
        </div>
        <Button onClick={() => navigate(`/agency/${agencyId}/accounts`)} className="gap-2">
          <Plus className="w-4 h-4" /> Add Account
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total MRR</CardTitle>
            <TrendingUp className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${(stats?.totalMrr ?? 0).toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">{(stats?.totalMrr ?? 0) === 0 ? "No revenue yet" : "Monthly recurring revenue"}</p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Accounts</CardTitle>
            <Building2 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.activeAccounts ?? 0} / {stats?.totalAccounts ?? 0}</div>
            <p className="text-xs text-muted-foreground">{stats?.homeServicesCount ?? 0} Home Services, {stats?.medSpaCount ?? 0} Med Spas</p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Leads Today</CardTitle>
            <Zap className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalLeadsToday ?? 0}</div>
            <p className="text-xs text-muted-foreground">Across all accounts</p>
          </CardContent>
        </Card>

        <Card className="bg-card border-primary/20 bg-primary/5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-primary">AI Handled</CardTitle>
            <Activity className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{stats?.totalLeadsHandledByAi ?? 0}</div>
            <p className="text-xs text-primary/80">Leads processed by Pulse</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="col-span-2 space-y-6">
          <h2 className="text-xl font-semibold tracking-tight">Active Accounts</h2>
          {accounts.length === 0 ? (
            <Card className="border-2 border-dashed border-gray-200">
              <CardContent className="flex flex-col items-center py-14 gap-3">
                <Building2 className="w-10 h-10 text-gray-200" />
                <p className="text-sm font-medium text-gray-500">No accounts yet for this agency</p>
                <Button
                  size="sm"
                  onClick={() => navigate(`/agency/${agencyId}/accounts`)}
                  className="gap-2"
                >
                  <Plus className="w-4 h-4" /> Add First Account
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {accounts.map((account) => (
                <Link key={account.id} href={`/accounts/${account.id}`} className="block">
                  <Card className="hover:bg-muted/50 transition-colors cursor-pointer border-border">
                    <div className="p-6 flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary">
                          {account.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="font-semibold text-lg">{account.name}</h3>
                          <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                            <span className="px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground text-xs font-medium">
                              {account.niche === "home_services" ? "Home Services" : account.niche === "med_spa" ? "Med Spa" : account.niche}
                            </span>
                            <span>•</span>
                            <span>${account.mrr.toLocaleString()} MRR</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-6">
                        <div className="text-right">
                          <div className="font-semibold">{account.leadsThisMonth} Leads</div>
                          <div className="text-xs text-muted-foreground text-green-500">{account.aiHandledPercent}% AI handled</div>
                        </div>
                        <div className={`w-3 h-3 rounded-full ${
                          account.status === "active" ? "bg-green-500" :
                          account.status === "warning" ? "bg-amber-500" : "bg-destructive"
                        }`} />
                      </div>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <h2 className="text-xl font-semibold tracking-tight">Pulse Live Feed</h2>
          <Card className="h-[600px] flex flex-col border-border">
            <div className="p-4 border-b border-border bg-muted/30 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span className="font-medium text-sm">System Active</span>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4 space-y-4">
              {pulseEvents.map((event) => (
                <div key={event.id} className="flex gap-4">
                  <div className="mt-1">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{event.accountName}</p>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(event.timestamp), "h:mm a")}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">{event.description}</p>
                    {event.outcome && (
                      <p className="text-xs text-green-500 mt-1 font-medium">✓ {event.outcome}</p>
                    )}
                  </div>
                </div>
              ))}
              {pulseEvents.length === 0 && (
                <div className="text-center py-8 text-muted-foreground text-sm">No activity yet</div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
