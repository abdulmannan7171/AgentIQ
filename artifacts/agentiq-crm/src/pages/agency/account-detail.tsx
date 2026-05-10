import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link, useLocation } from "wouter";
import {
  ArrowLeft,
  ExternalLink,
  TrendingUp,
  Users,
  Zap,
  Loader2,
  Building2,
  Pause,
  RotateCcw,
  Archive,
  LayoutDashboard,
  Pencil,
  Settings,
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
import { useToast } from "@/hooks/use-toast";

const NICHE_OPTIONS: { value: string; label: string }[] = [
  { value: "home_services", label: "Home Services" },
  { value: "med_spa", label: "Med Spa" },
  { value: "real_estate", label: "Real Estate" },
  { value: "dental", label: "Dental" },
  { value: "restaurant", label: "Restaurant" },
  { value: "retail", label: "Retail" },
  { value: "other", label: "Other" },
];

const NICHE_LABELS: Record<string, string> = Object.fromEntries(NICHE_OPTIONS.map(o => [o.value, o.label]));

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-100 text-green-700",
  suspended: "bg-amber-100 text-amber-700",
  archived: "bg-gray-100 text-gray-600",
};

const TIMEZONE_OPTIONS = [
  "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles",
  "America/Phoenix", "America/Anchorage", "Pacific/Honolulu",
  "Europe/London", "Europe/Paris", "Asia/Tokyo", "Asia/Shanghai", "Australia/Sydney",
];
const CURRENCY_OPTIONS = ["USD", "EUR", "GBP", "CAD", "AUD", "JPY", "INR"];
const LANGUAGE_OPTIONS = ["en", "es", "fr", "de", "pt", "ja", "zh"];

interface AccountData {
  id: number;
  name: string;
  niche: string;
  subNiche?: string | null;
  agencyBrand: string;
  status: string;
  mrr: number;
  leadsThisMonth: number;
  aiHandledPercent: number;
  agencyId: number | null;
  type?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  description?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  country?: string | null;
  timezone?: string | null;
  currency?: string | null;
  language?: string | null;
  facebook?: string | null;
  instagram?: string | null;
  twitter?: string | null;
  linkedin?: string | null;
  youtube?: string | null;
  createdAt?: string;
}

export function AccountDetail({ accountId }: { accountId: number }) {
  const { agencyId, refreshQuota } = useAgency();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [account, setAccount] = useState<AccountData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAccount = useCallback(() => {
    setLoading(true);
    apiFetch<AccountData>(`/accounts/${accountId}`)
      .then(a => { setAccount(a); setLoading(false); })
      .catch(() => { setAccount(null); setLoading(false); });
  }, [accountId]);

  useEffect(() => { loadAccount(); }, [loadAccount]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!account) {
    return (
      <div className="text-center py-16">
        <Building2 className="w-10 h-10 text-gray-200 mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">Account not found.</p>
        <Link href={`/agency/${agencyId}/manage-accounts`}>
          <Button variant="outline" className="mt-4">Back to Accounts</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href={`/agency/${agencyId}/manage-accounts`}>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center font-bold text-primary text-lg">
            {account.name.substring(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight">{account.name}</h1>
              <Badge className={STATUS_COLORS[account.status] ?? "bg-gray-100 text-gray-600"}>
                {account.status}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {NICHE_LABELS[account.niche] ?? account.niche}
              {account.email && <> · {account.email}</>}
            </p>
          </div>
        </div>
        <Link href={`/accounts/${account.id}`}>
          <Button variant="outline" className="gap-2">
            <ExternalLink className="w-4 h-4" />
            Open CRM
          </Button>
        </Link>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview" className="gap-1.5 text-xs">
            <LayoutDashboard className="w-3.5 h-3.5" /> Overview
          </TabsTrigger>
          <TabsTrigger value="edit" className="gap-1.5 text-xs">
            <Pencil className="w-3.5 h-3.5" /> Edit Profile
          </TabsTrigger>
          <TabsTrigger value="settings" className="gap-1.5 text-xs">
            <Settings className="w-3.5 h-3.5" /> Settings
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <OverviewTab account={account} onStatusChange={(status) => {
            apiFetch(`/accounts/${account.id}/status`, {
              method: "PATCH",
              body: JSON.stringify({ status }),
            }).then(() => {
              toast({ title: "Status updated", description: `Account is now ${status}.` });
              loadAccount();
              refreshQuota();
            }).catch(err => {
              toast({ title: "Error", description: err instanceof Error ? err.message : "Failed.", variant: "destructive" });
            });
          }} />
        </TabsContent>

        <TabsContent value="edit" className="mt-4">
          <EditProfileTab account={account} onSaved={loadAccount} />
        </TabsContent>

        <TabsContent value="settings" className="mt-4">
          <SettingsTab account={account} onSaved={loadAccount} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ── Overview Tab ─────────────────────────────────────────────── */
function OverviewTab({ account, onStatusChange }: { account: AccountData; onStatusChange: (status: string) => void }) {
  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <TrendingUp className="w-3.5 h-3.5" /> Monthly Revenue
            </div>
            <div className="text-2xl font-bold">${account.mrr.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <Users className="w-3.5 h-3.5" /> Leads This Month
            </div>
            <div className="text-2xl font-bold">{account.leadsThisMonth}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <Zap className="w-3.5 h-3.5 text-amber-500" /> AI Handled
            </div>
            <div className="text-2xl font-bold text-green-600">{account.aiHandledPercent}%</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="text-xs text-muted-foreground mb-1">Status</div>
            <Badge className={`text-sm ${STATUS_COLORS[account.status] ?? "bg-gray-100 text-gray-600"}`}>
              {account.status}
            </Badge>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader><CardTitle className="text-base">Quick Actions</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Link href={`/accounts/${account.id}`}>
            <Button variant="outline" className="gap-2">
              <ExternalLink className="w-4 h-4" /> Open Account CRM
            </Button>
          </Link>
          {account.status === "active" && (
            <Button variant="outline" className="gap-2 text-amber-600 border-amber-200 hover:bg-amber-50" onClick={() => onStatusChange("suspended")}>
              <Pause className="w-4 h-4" /> Suspend Account
            </Button>
          )}
          {account.status === "suspended" && (
            <Button variant="outline" className="gap-2 text-green-600 border-green-200 hover:bg-green-50" onClick={() => onStatusChange("active")}>
              <RotateCcw className="w-4 h-4" /> Reactivate Account
            </Button>
          )}
          {account.status !== "archived" && (
            <Button variant="outline" className="gap-2 text-destructive border-red-200 hover:bg-red-50" onClick={() => onStatusChange("archived")}>
              <Archive className="w-4 h-4" /> Archive Account
            </Button>
          )}
          {account.status === "archived" && (
            <Button variant="outline" className="gap-2 text-green-600 border-green-200 hover:bg-green-50" onClick={() => onStatusChange("active")}>
              <RotateCcw className="w-4 h-4" /> Restore Account
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Account Info */}
      <Card>
        <CardHeader><CardTitle className="text-base">Account Information</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3 text-sm">
            <InfoRow label="Business Name" value={account.name} />
            <InfoRow label="Niche" value={NICHE_LABELS[account.niche] ?? account.niche} />
            <InfoRow label="Email" value={account.email} />
            <InfoRow label="Phone" value={account.phone} />
            <InfoRow label="Website" value={account.website} />
            <InfoRow label="Address" value={[account.address, account.city, account.state, account.zip].filter(Boolean).join(", ")} />
            <InfoRow label="Country" value={account.country} />
            <InfoRow label="Timezone" value={account.timezone} />
            <InfoRow label="Currency" value={account.currency} />
            <InfoRow label="Language" value={account.language} />
            <InfoRow label="Created" value={account.createdAt ? new Date(account.createdAt).toLocaleDateString() : null} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between py-1 border-b border-gray-50">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right">{value || "—"}</span>
    </div>
  );
}

/* ── Edit Profile Tab ─────────────────────────────────────────── */
function EditProfileTab({ account, onSaved }: { account: AccountData; onSaved: () => void }) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: account.name,
    niche: account.niche,
    subNiche: account.subNiche ?? "",
    email: account.email ?? "",
    phone: account.phone ?? "",
    website: account.website ?? "",
    description: account.description ?? "",
    address: account.address ?? "",
    city: account.city ?? "",
    state: account.state ?? "",
    zip: account.zip ?? "",
    country: account.country ?? "",
    facebook: account.facebook ?? "",
    instagram: account.instagram ?? "",
    twitter: account.twitter ?? "",
    linkedin: account.linkedin ?? "",
    youtube: account.youtube ?? "",
  });

  function update(key: string, value: string) {
    setForm(f => ({ ...f, [key]: value }));
  }

  async function handleSave() {
    if (!form.name.trim()) {
      toast({ title: "Error", description: "Business name is required.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await apiFetch(`/accounts/${account.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: form.name.trim(),
          niche: form.niche,
          email: form.email || null,
          phone: form.phone || null,
          website: form.website || null,
          description: form.description || null,
          address: form.address || null,
          city: form.city || null,
          state: form.state || null,
          zip: form.zip || null,
          country: form.country || null,
          facebook: form.facebook || null,
          instagram: form.instagram || null,
          twitter: form.twitter || null,
          linkedin: form.linkedin || null,
          youtube: form.youtube || null,
        }),
      });
      toast({ title: "Saved", description: "Account profile updated." });
      onSaved();
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Failed to save.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle className="text-base">Business Profile</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Business Name <span className="text-destructive">*</span></Label>
              <Input value={form.name} onChange={e => update("name", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Niche</Label>
              <Select value={form.niche} onValueChange={v => update("niche", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {NICHE_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={e => update("email", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input value={form.phone} onChange={e => update("phone", e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Website</Label>
              <Input value={form.website} onChange={e => update("website", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Sub-Niche</Label>
              <Input value={form.subNiche} onChange={e => update("subNiche", e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea rows={3} value={form.description} onChange={e => update("description", e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Address</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Address</Label>
              <Input value={form.address} onChange={e => update("address", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>City</Label>
              <Input value={form.city} onChange={e => update("city", e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
            <div className="space-y-1.5">
              <Label>State</Label>
              <Input value={form.state} onChange={e => update("state", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>ZIP</Label>
              <Input value={form.zip} onChange={e => update("zip", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Country</Label>
              <Input value={form.country} onChange={e => update("country", e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Social Links</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Facebook</Label>
              <Input value={form.facebook} onChange={e => update("facebook", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Instagram</Label>
              <Input value={form.instagram} onChange={e => update("instagram", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Twitter / X</Label>
              <Input value={form.twitter} onChange={e => update("twitter", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>LinkedIn</Label>
              <Input value={form.linkedin} onChange={e => update("linkedin", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>YouTube</Label>
              <Input value={form.youtube} onChange={e => update("youtube", e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end pb-6">
        <Button onClick={handleSave} disabled={saving} className="min-w-32">
          {saving ? <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Saving...</> : "Save Changes"}
        </Button>
      </div>
    </div>
  );
}

/* ── Settings Tab ─────────────────────────────────────────────── */
function SettingsTab({ account, onSaved }: { account: AccountData; onSaved: () => void }) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    timezone: account.timezone ?? "",
    currency: account.currency ?? "",
    language: account.language ?? "",
  });

  async function handleSave() {
    setSaving(true);
    try {
      await apiFetch(`/accounts/${account.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          timezone: form.timezone || null,
          currency: form.currency || null,
          language: form.language || null,
        }),
      });
      toast({ title: "Saved", description: "Settings updated." });
      onSaved();
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Failed.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Account Configuration</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <Label>Timezone</Label>
            <Select value={form.timezone || "none"} onValueChange={v => setForm(f => ({ ...f, timezone: v === "none" ? "" : v }))}>
              <SelectTrigger><SelectValue placeholder="Select timezone" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Not set</SelectItem>
                {TIMEZONE_OPTIONS.map(tz => <SelectItem key={tz} value={tz}>{tz.replace(/_/g, " ")}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Currency</Label>
            <Select value={form.currency || "none"} onValueChange={v => setForm(f => ({ ...f, currency: v === "none" ? "" : v }))}>
              <SelectTrigger><SelectValue placeholder="Select currency" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Not set</SelectItem>
                {CURRENCY_OPTIONS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Language</Label>
            <Select value={form.language || "none"} onValueChange={v => setForm(f => ({ ...f, language: v === "none" ? "" : v }))}>
              <SelectTrigger><SelectValue placeholder="Select language" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Not set</SelectItem>
                {LANGUAGE_OPTIONS.map(l => <SelectItem key={l} value={l}>{l.toUpperCase()}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex justify-end pt-2">
          <Button onClick={handleSave} disabled={saving} className="min-w-32">
            {saving ? <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Saving...</> : "Save Settings"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
