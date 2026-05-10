import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Building2, Users, TrendingUp, Loader2 } from "lucide-react";
import { useAgency } from "@/contexts/agency-context";
import { apiFetch } from "@/lib/api";
import { QuotaBanner } from "@/components/agency/QuotaBanner";

interface AgencyStats {
  totalAccounts: number;
  activeAccounts: number;
  totalMrr: number;
  homeServicesCount: number;
  medSpaCount: number;
}

export function AgencyUsage() {
  const { agencyId, quota } = useAgency();
  const [stats, setStats] = useState<AgencyStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<AgencyStats>(`/agency/${agencyId}/stats`)
      .then(setStats)
      .catch(() => setStats(null))
      .finally(() => setLoading(false));
  }, [agencyId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Usage</h1>
        <p className="text-muted-foreground mt-1">Monitor your agency resource usage and limits.</p>
      </div>

      {/* Quota Banners */}
      {quota && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <QuotaBanner used={quota.accounts.used} max={quota.accounts.max} label="Accounts" />
          <QuotaBanner used={quota.members.used} max={quota.members.max} label="Members" />
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <Building2 className="w-3.5 h-3.5" /> Total Accounts
            </div>
            <div className="text-2xl font-bold">{stats?.totalAccounts ?? 0}</div>
            <div className="text-xs text-muted-foreground mt-1">
              {stats?.activeAccounts ?? 0} active
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <Users className="w-3.5 h-3.5" /> Members
            </div>
            <div className="text-2xl font-bold">{quota?.members.used ?? 0}</div>
            {quota?.members.max !== null && (
              <div className="text-xs text-muted-foreground mt-1">
                of {quota?.members.max} allowed
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <TrendingUp className="w-3.5 h-3.5" /> Total MRR
            </div>
            <div className="text-2xl font-bold">${(stats?.totalMrr ?? 0).toLocaleString()}</div>
          </CardContent>
        </Card>
      </div>

      {/* Niche Breakdown */}
      {stats && (stats.homeServicesCount > 0 || stats.medSpaCount > 0) && (
        <Card>
          <CardHeader><CardTitle className="text-base">Account Breakdown by Niche</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {stats.homeServicesCount > 0 && (
                <NicheBar label="Home Services" count={stats.homeServicesCount} total={stats.totalAccounts} color="bg-blue-500" />
              )}
              {stats.medSpaCount > 0 && (
                <NicheBar label="Med Spa" count={stats.medSpaCount} total={stats.totalAccounts} color="bg-purple-500" />
              )}
              {stats.totalAccounts - stats.homeServicesCount - stats.medSpaCount > 0 && (
                <NicheBar
                  label="Other"
                  count={stats.totalAccounts - stats.homeServicesCount - stats.medSpaCount}
                  total={stats.totalAccounts}
                  color="bg-gray-400"
                />
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function NicheBar({ label, count, total, color }: { label: string; count: number; total: number; color: string }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-sm mb-1">
        <span className="text-gray-700 font-medium">{label}</span>
        <span className="text-muted-foreground">{count} ({pct}%)</span>
      </div>
      <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
