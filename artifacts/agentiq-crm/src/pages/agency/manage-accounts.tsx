import { useState, useEffect, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import {
  Building2,
  TrendingUp,
  Users,
  Zap,
  Plus,
  Search,
  MoreHorizontal,
  ExternalLink,
  Pencil,
  Pause,
  Archive,
  RotateCcw,
} from "lucide-react";
import { useAgency } from "@/contexts/agency-context";
import { apiFetch } from "@/lib/api";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { QuotaBanner } from "@/components/agency/QuotaBanner";

const NICHE_LABELS: Record<string, string> = {
  home_services: "Home Services",
  med_spa: "Med Spa",
  real_estate: "Real Estate",
  dental: "Dental",
  restaurant: "Restaurant",
  retail: "Retail",
  other: "Other",
};

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-500",
  suspended: "bg-amber-500",
  archived: "bg-gray-400",
};

interface Account {
  id: number;
  name: string;
  niche: string;
  agencyBrand: string;
  status: string;
  mrr: number;
  leadsThisMonth: number;
  aiHandledPercent: number;
  agencyId: number | null;
  email?: string | null;
  phone?: string | null;
  createdAt?: string;
}

export function ManageAccountsList() {
  const { agencyId, quota, refreshQuota } = useAgency();
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const loadAccounts = useCallback(() => {
    if (!agencyId) return;
    setIsLoading(true);
    apiFetch<Account[]>(`/accounts?agencyId=${agencyId}`)
      .then(data => { setAccounts(data); setIsLoading(false); })
      .catch(() => setIsLoading(false));
  }, [agencyId]);

  useEffect(() => { loadAccounts(); }, [loadAccounts]);

  async function handleStatusChange(accountId: number, status: string) {
    try {
      await apiFetch(`/accounts/${accountId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast({ title: "Status updated", description: `Account has been ${status}.` });
      loadAccounts();
      refreshQuota();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update status.";
      toast({ title: "Error", description: msg, variant: "destructive" });
    }
  }

  const atLimit = quota?.accounts.max !== null && quota?.accounts.max !== undefined
    && quota.accounts.used >= quota.accounts.max;

  const filtered = accounts.filter(a => {
    const matchSearch = a.name.toLowerCase().includes(search.toLowerCase()) ||
      (a.agencyBrand || "").toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || a.status === statusFilter;
    return matchSearch && matchStatus;
  });

  if (isLoading) {
    return <div className="p-8 text-muted-foreground text-sm">Loading accounts...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Manage Accounts</h1>
          <p className="text-muted-foreground mt-1">Create, edit, and manage your client accounts.</p>
        </div>
        <Link href={`/agency/${agencyId}/manage-accounts/create`}>
          <Button
            className="gap-2"
            disabled={atLimit}
            title={atLimit ? "Account limit reached" : undefined}
            onClick={e => {
              if (atLimit) {
                e.preventDefault();
                toast({
                  title: "Account limit reached",
                  description: `You have reached the maximum of ${quota?.accounts.max} accounts. Contact your administrator to increase the limit.`,
                  variant: "destructive",
                });
              }
            }}
          >
            <Plus className="w-4 h-4" />
            Create Account
          </Button>
        </Link>
      </div>

      {quota && (
        <QuotaBanner
          used={quota.accounts.used}
          max={quota.accounts.max}
          label="Accounts"
        />
      )}

      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
          <Input
            placeholder="Search accounts..."
            className="pl-9"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="suspended">Suspended</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground">{filtered.length} account{filtered.length !== 1 ? "s" : ""}</span>
      </div>

      <div className="grid gap-3">
        {filtered.map((account) => (
          <div key={account.id} className="relative group">
            <Link href={`/agency/${agencyId}/manage-accounts/${account.id}`} className="block">
              <Card className="hover:border-blue-200 hover:shadow-sm transition-all cursor-pointer border-border">
                <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center font-bold text-primary text-lg shrink-0">
                      {account.name.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-semibold text-base">{account.name}</h3>
                      <div className="flex items-center gap-2 mt-0.5 text-sm text-muted-foreground">
                        <Badge variant="secondary" className="text-xs font-medium">
                          {NICHE_LABELS[account.niche] ?? account.niche}
                        </Badge>
                        {account.email && (
                          <>
                            <span className="text-gray-300">·</span>
                            <span className="text-xs">{account.email}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 text-sm">
                    <div className="flex flex-col items-end">
                      <span className="text-muted-foreground flex items-center gap-1 text-xs"><TrendingUp className="w-3 h-3"/> MRR</span>
                      <span className="font-semibold">${account.mrr.toLocaleString()}</span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-muted-foreground flex items-center gap-1 text-xs"><Users className="w-3 h-3"/> Leads</span>
                      <span className="font-semibold">{account.leadsThisMonth}</span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-muted-foreground flex items-center gap-1 text-xs"><Zap className="w-3 h-3 text-amber-500"/> AI</span>
                      <span className="font-semibold text-green-600">{account.aiHandledPercent}%</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${STATUS_COLORS[account.status] ?? "bg-gray-400"}`} />
                      <span className="capitalize text-xs text-muted-foreground">{account.status}</span>
                    </div>
                  </div>
                </div>
              </Card>
            </Link>
            <div className="absolute right-3 top-3">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity">
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <Link href={`/accounts/${account.id}`} className="flex items-center gap-2">
                      <ExternalLink className="w-3.5 h-3.5" /> Open CRM
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href={`/agency/${agencyId}/manage-accounts/${account.id}`} className="flex items-center gap-2">
                      <Pencil className="w-3.5 h-3.5" /> Edit Details
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {account.status === "active" && (
                    <DropdownMenuItem
                      className="flex items-center gap-2 text-amber-600 focus:text-amber-600"
                      onClick={(e) => { e.preventDefault(); handleStatusChange(account.id, "suspended"); }}
                    >
                      <Pause className="w-3.5 h-3.5" /> Suspend
                    </DropdownMenuItem>
                  )}
                  {account.status === "suspended" && (
                    <DropdownMenuItem
                      className="flex items-center gap-2 text-green-600 focus:text-green-600"
                      onClick={(e) => { e.preventDefault(); handleStatusChange(account.id, "active"); }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Reactivate
                    </DropdownMenuItem>
                  )}
                  {account.status !== "archived" && (
                    <DropdownMenuItem
                      className="flex items-center gap-2 text-destructive focus:text-destructive"
                      onClick={(e) => { e.preventDefault(); handleStatusChange(account.id, "archived"); }}
                    >
                      <Archive className="w-3.5 h-3.5" /> Archive
                    </DropdownMenuItem>
                  )}
                  {account.status === "archived" && (
                    <DropdownMenuItem
                      className="flex items-center gap-2 text-green-600 focus:text-green-600"
                      onClick={(e) => { e.preventDefault(); handleStatusChange(account.id, "active"); }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Restore
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <Card>
            <CardContent className="py-16 text-center">
              <Building2 className="w-10 h-10 text-gray-200 mx-auto mb-3" />
              <p className="text-sm font-medium text-muted-foreground">
                {search || statusFilter !== "all" ? "No accounts match your filters." : "No accounts yet."}
              </p>
              {!search && statusFilter === "all" && !atLimit && (
                <Link href={`/agency/${agencyId}/manage-accounts/create`}>
                  <Button className="mt-4 gap-2">
                    <Plus className="w-4 h-4" /> Create Your First Account
                  </Button>
                </Link>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
