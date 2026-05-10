/**
 * AdminAgencyManagement — /admin/manage-agencies/:agencyId
 *
 * SuperAdmin agency root management page with tabbed sections:
 * Overview, Settings, Access Limits, Products, Subscription, Security.
 */

import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { apiFetch } from "@/lib/api";
import {
  ArrowLeft,
  Building2,
  Settings,
  Shield,
  Package,
  CreditCard,
  Lock,
  BarChart3,
  Loader2,
  Save,
  Users,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

interface AgencyManagementProps {
  agencyId: number;
}

interface AgencyData {
  id: number;
  name: string;
  slug: string;
  ownerName: string;
  ownerEmail: string;
  plan: string;
  status: string;
  logoUrl: string | null;
  brandColor: string | null;
  customDomain: string | null;
  businessName: string | null;
  maxAccounts: number | null;
  maxMembers: number | null;
  maxAccountMembers: number | null;
  subscriptionTier: string;
  subscriptionStatus: string;
  trialEndsAt: string | null;
  securityConfig: Record<string, unknown>;
  usage: {
    members: number;
    accounts: number;
    products: number;
  };
}

interface ProductAssignment {
  id: number;
  name: string;
  slug: string;
  icon: string | null;
  color: string | null;
  isActive: boolean;
  isAssigned: boolean;
  isEnabled: boolean;
  featureRestrictions: Record<string, unknown>;
  expiresAt: string | null;
  assignmentId: number | null;
}

// ── Overview Tab ──────────────────────────────────────────────────────────────

function OverviewTab({ agency }: { agency: AgencyData }) {
  const stats = [
    { label: "Accounts", value: agency.usage.accounts, limit: agency.maxAccounts, icon: Layers },
    { label: "Members", value: agency.usage.members, limit: agency.maxMembers, icon: Users },
    { label: "Products", value: agency.usage.products, limit: null, icon: Package },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stats.map((s) => (
          <Card key={s.label} className="border-gray-200">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-indigo-50 flex items-center justify-center">
                  <s.icon className="w-5 h-5 text-indigo-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">{s.label}</p>
                  <p className="text-xl font-bold text-gray-900">
                    {s.value}
                    {s.limit !== null && (
                      <span className="text-sm font-normal text-gray-400"> / {s.limit}</span>
                    )}
                    {s.limit === null && s.label !== "Products" && (
                      <span className="text-sm font-normal text-gray-400"> / unlimited</span>
                    )}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-gray-200">
        <CardHeader><CardTitle className="text-sm font-semibold">Agency Details</CardTitle></CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
            <div><dt className="text-gray-500">Name</dt><dd className="font-medium">{agency.name}</dd></div>
            <div><dt className="text-gray-500">Slug</dt><dd className="font-mono text-gray-600">{agency.slug}</dd></div>
            <div><dt className="text-gray-500">Owner</dt><dd className="font-medium">{agency.ownerName}</dd></div>
            <div><dt className="text-gray-500">Owner Email</dt><dd className="text-gray-600">{agency.ownerEmail}</dd></div>
            <div><dt className="text-gray-500">Plan</dt><dd><Badge variant="outline" className="capitalize">{agency.plan}</Badge></dd></div>
            <div><dt className="text-gray-500">Status</dt><dd><Badge variant={agency.status === "active" ? "default" : "secondary"} className="capitalize">{agency.status}</Badge></dd></div>
            <div><dt className="text-gray-500">Subscription Tier</dt><dd className="capitalize">{agency.subscriptionTier}</dd></div>
            <div><dt className="text-gray-500">Subscription Status</dt><dd className="capitalize">{agency.subscriptionStatus}</dd></div>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}

// ── Settings Tab ──────────────────────────────────────────────────────────────

function SettingsTab({ agency, onSaved }: { agency: AgencyData; onSaved: () => void }) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: agency.name,
    slug: agency.slug,
    ownerName: agency.ownerName,
    ownerEmail: agency.ownerEmail,
    plan: agency.plan,
    status: agency.status,
    logoUrl: agency.logoUrl ?? "",
    brandColor: agency.brandColor ?? "",
    customDomain: agency.customDomain ?? "",
    businessName: agency.businessName ?? "",
  });

  async function handleSave() {
    setSaving(true);
    try {
      await apiFetch(`/admin/agencies/${agency.id}`, {
        method: "PATCH",
        body: JSON.stringify(form),
      });
      toast({ title: "Agency settings updated" });
      onSaved();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="border-gray-200">
      <CardHeader><CardTitle className="text-sm font-semibold">Agency Settings</CardTitle></CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label>Slug</Label><Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} /></div>
          <div><Label>Owner Name</Label><Input value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} /></div>
          <div><Label>Owner Email</Label><Input value={form.ownerEmail} onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })} /></div>
          <div>
            <Label>Plan</Label>
            <Select value={form.plan} onValueChange={(v) => setForm({ ...form, plan: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="starter">Starter</SelectItem>
                <SelectItem value="pro">Pro</SelectItem>
                <SelectItem value="enterprise">Enterprise</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>Business Name</Label><Input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} /></div>
          <div><Label>Custom Domain</Label><Input value={form.customDomain} onChange={(e) => setForm({ ...form, customDomain: e.target.value })} placeholder="e.g. crm.yourdomain.com" /></div>
          <div><Label>Brand Color</Label><Input value={form.brandColor} onChange={(e) => setForm({ ...form, brandColor: e.target.value })} placeholder="#6366f1" /></div>
          <div><Label>Logo URL</Label><Input value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} placeholder="https://..." /></div>
        </div>
        <div className="mt-6 flex justify-end">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Save Settings
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Access Limits Tab ─────────────────────────────────────────────────────────

function LimitsTab({ agency, onSaved }: { agency: AgencyData; onSaved: () => void }) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [limits, setLimits] = useState({
    maxAccounts: agency.maxAccounts,
    maxMembers: agency.maxMembers,
    maxAccountMembers: agency.maxAccountMembers,
  });

  function handleChange(field: string, value: string) {
    const parsed = value === "" ? null : parseInt(value);
    setLimits({ ...limits, [field]: isNaN(parsed as number) ? null : parsed });
  }

  async function handleSave() {
    setSaving(true);
    try {
      await apiFetch(`/admin/agencies/${agency.id}/limits`, {
        method: "PATCH",
        body: JSON.stringify(limits),
      });
      toast({ title: "Access limits updated" });
      onSaved();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  const limitFields = [
    { key: "maxAccounts", label: "Max Accounts", current: agency.usage.accounts, description: "Maximum number of sub-accounts this agency can create" },
    { key: "maxMembers", label: "Max Agency Members", current: agency.usage.members, description: "Maximum number of team members at the agency level" },
    { key: "maxAccountMembers", label: "Max Account Members", current: 0, description: "Maximum members per account under this agency" },
  ];

  return (
    <Card className="border-gray-200">
      <CardHeader><CardTitle className="text-sm font-semibold">Access Limits</CardTitle></CardHeader>
      <CardContent>
        <div className="space-y-6">
          {limitFields.map((f) => (
            <div key={f.key} className="flex items-start gap-6 pb-4 border-b border-gray-100 last:border-0 last:pb-0">
              <div className="flex-1">
                <Label className="font-medium">{f.label}</Label>
                <p className="text-xs text-gray-500 mt-0.5">{f.description}</p>
                {f.key !== "maxAccountMembers" && (
                  <p className="text-xs text-gray-400 mt-1">
                    Current usage: {f.current}{" "}
                    {(limits as any)[f.key] !== null && (
                      <span className={f.current >= ((limits as any)[f.key] ?? Infinity) ? "text-red-500 font-medium" : ""}>
                        / {(limits as any)[f.key]}
                      </span>
                    )}
                  </p>
                )}
              </div>
              <div className="w-32">
                <Input
                  type="number"
                  min={0}
                  value={(limits as any)[f.key] ?? ""}
                  onChange={(e) => handleChange(f.key, e.target.value)}
                  placeholder="Unlimited"
                />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6 flex justify-end">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Save Limits
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Products Tab ──────────────────────────────────────────────────────────────

function ProductsTab({ agency }: { agency: AgencyData }) {
  const { toast } = useToast();
  const [products, setProducts] = useState<ProductAssignment[]>([]);
  const [loading, setLoading] = useState(true);

  const loadProducts = useCallback(async () => {
    try {
      const data = await apiFetch<ProductAssignment[]>(`/admin/agencies/${agency.id}/products`);
      setProducts(data);
    } catch (e: any) {
      toast({ title: "Error loading products", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [agency.id, toast]);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  async function toggleProduct(product: ProductAssignment) {
    try {
      await apiFetch(`/admin/agencies/${agency.id}/products/${product.id}`, {
        method: "PUT",
        body: JSON.stringify({
          isEnabled: product.isAssigned ? !product.isEnabled : true,
          featureRestrictions: product.featureRestrictions,
        }),
      });
      loadProducts();
      toast({ title: product.isAssigned ? "Product updated" : "Product assigned" });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  }

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-gray-400" /></div>;

  return (
    <div className="space-y-3">
      {products.map((p) => (
        <Card key={p.id} className="border-gray-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-white text-sm font-bold"
                  style={{ backgroundColor: p.color ?? "#6366f1" }}
                >
                  {p.icon ?? p.name.charAt(0)}
                </div>
                <div>
                  <p className="font-medium text-sm text-gray-900">{p.name}</p>
                  <p className="text-xs text-gray-500">{p.slug}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {!p.isActive && (
                  <Badge variant="secondary" className="text-xs">Inactive in catalog</Badge>
                )}
                <Switch
                  checked={p.isAssigned && p.isEnabled}
                  onCheckedChange={() => toggleProduct(p)}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ── Subscription Tab ──────────────────────────────────────────────────────────

function SubscriptionTab({ agency, onSaved }: { agency: AgencyData; onSaved: () => void }) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    subscriptionTier: agency.subscriptionTier,
    subscriptionStatus: agency.subscriptionStatus,
    trialEndsAt: agency.trialEndsAt ? agency.trialEndsAt.split("T")[0] : "",
  });

  async function handleSave() {
    setSaving(true);
    try {
      await apiFetch(`/admin/agencies/${agency.id}/subscription`, {
        method: "PATCH",
        body: JSON.stringify({
          subscriptionTier: form.subscriptionTier,
          subscriptionStatus: form.subscriptionStatus,
          trialEndsAt: form.trialEndsAt || null,
        }),
      });
      toast({ title: "Subscription updated" });
      onSaved();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="border-gray-200">
      <CardHeader><CardTitle className="text-sm font-semibold">Subscription Management</CardTitle></CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label>Subscription Tier</Label>
            <Select value={form.subscriptionTier} onValueChange={(v) => setForm({ ...form, subscriptionTier: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="free">Free</SelectItem>
                <SelectItem value="starter">Starter</SelectItem>
                <SelectItem value="pro">Pro</SelectItem>
                <SelectItem value="enterprise">Enterprise</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Subscription Status</Label>
            <Select value={form.subscriptionStatus} onValueChange={(v) => setForm({ ...form, subscriptionStatus: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="trial">Trial</SelectItem>
                <SelectItem value="past_due">Past Due</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Trial Ends At</Label>
            <Input
              type="date"
              value={form.trialEndsAt}
              onChange={(e) => setForm({ ...form, trialEndsAt: e.target.value })}
            />
            <p className="text-xs text-gray-500 mt-1">Leave empty for no trial period</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Save Subscription
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Security Tab ──────────────────────────────────────────────────────────────

function SecurityTab({ agency, onSaved }: { agency: AgencyData; onSaved: () => void }) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const config = agency.securityConfig as {
    enforceIpWhitelist?: boolean;
    allowedIps?: string[];
    enforce2FA?: boolean;
    sessionTimeoutMinutes?: number;
  };

  const [form, setForm] = useState({
    enforceIpWhitelist: config.enforceIpWhitelist ?? false,
    allowedIps: (config.allowedIps ?? []).join(", "),
    enforce2FA: config.enforce2FA ?? false,
    sessionTimeoutMinutes: config.sessionTimeoutMinutes ?? 60,
  });

  async function handleSave() {
    setSaving(true);
    try {
      const securityConfig = {
        enforceIpWhitelist: form.enforceIpWhitelist,
        allowedIps: form.allowedIps
          .split(",")
          .map((ip) => ip.trim())
          .filter(Boolean),
        enforce2FA: form.enforce2FA,
        sessionTimeoutMinutes: form.sessionTimeoutMinutes,
      };
      await apiFetch(`/admin/agencies/${agency.id}/security`, {
        method: "PATCH",
        body: JSON.stringify({ securityConfig }),
      });
      toast({ title: "Security settings updated" });
      onSaved();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="border-gray-200">
      <CardHeader><CardTitle className="text-sm font-semibold">Security & Fencing Rules</CardTitle></CardHeader>
      <CardContent>
        <div className="space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-gray-100">
            <div>
              <Label className="font-medium">Enforce IP Whitelist</Label>
              <p className="text-xs text-gray-500 mt-0.5">Only allow access from specified IP addresses</p>
            </div>
            <Switch
              checked={form.enforceIpWhitelist}
              onCheckedChange={(v) => setForm({ ...form, enforceIpWhitelist: v })}
            />
          </div>
          {form.enforceIpWhitelist && (
            <div>
              <Label>Allowed IP Addresses</Label>
              <Input
                value={form.allowedIps}
                onChange={(e) => setForm({ ...form, allowedIps: e.target.value })}
                placeholder="e.g. 192.168.1.1, 10.0.0.0/8"
              />
              <p className="text-xs text-gray-500 mt-1">Comma-separated list of IP addresses or CIDR ranges</p>
            </div>
          )}
          <div className="flex items-center justify-between pb-4 border-b border-gray-100">
            <div>
              <Label className="font-medium">Enforce 2FA</Label>
              <p className="text-xs text-gray-500 mt-0.5">Require two-factor authentication for all agency members</p>
            </div>
            <Switch
              checked={form.enforce2FA}
              onCheckedChange={(v) => setForm({ ...form, enforce2FA: v })}
            />
          </div>
          <div className="flex items-start justify-between">
            <div>
              <Label className="font-medium">Session Timeout</Label>
              <p className="text-xs text-gray-500 mt-0.5">Auto-logout after inactivity (in minutes)</p>
            </div>
            <div className="w-24">
              <Input
                type="number"
                min={5}
                value={form.sessionTimeoutMinutes}
                onChange={(e) => setForm({ ...form, sessionTimeoutMinutes: parseInt(e.target.value) || 60 })}
              />
            </div>
          </div>
        </div>
        <div className="mt-6 flex justify-end">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Save Security
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export function AdminAgencyManagement({ agencyId }: AgencyManagementProps) {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [agency, setAgency] = useState<AgencyData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAgency = useCallback(async () => {
    try {
      const data = await apiFetch<AgencyData>(`/admin/agencies/${agencyId}/management`);
      setAgency(data);
    } catch (e: any) {
      toast({ title: "Error loading agency", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [agencyId, toast]);

  useEffect(() => { loadAgency(); }, [loadAgency]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!agency) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Agency not found</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/admin/manage-agencies")}>
          Back to Agencies
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => navigate("/admin/manage-agencies")}>
          <ArrowLeft className="w-4 h-4 mr-1" /> Back
        </Button>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center">
            <Building2 className="w-5 h-5 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900">{agency.name}</h1>
            <p className="text-xs text-gray-500">{agency.slug} &middot; {agency.ownerEmail}</p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Badge variant={agency.status === "active" ? "default" : "secondary"} className="capitalize">{agency.status}</Badge>
          <Badge variant="outline" className="capitalize">{agency.subscriptionTier}</Badge>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="bg-gray-100/80 p-1">
          <TabsTrigger value="overview" className="gap-1.5 text-xs">
            <BarChart3 className="w-3.5 h-3.5" /> Overview
          </TabsTrigger>
          <TabsTrigger value="settings" className="gap-1.5 text-xs">
            <Settings className="w-3.5 h-3.5" /> Settings
          </TabsTrigger>
          <TabsTrigger value="limits" className="gap-1.5 text-xs">
            <Shield className="w-3.5 h-3.5" /> Access Limits
          </TabsTrigger>
          <TabsTrigger value="products" className="gap-1.5 text-xs">
            <Package className="w-3.5 h-3.5" /> Products
          </TabsTrigger>
          <TabsTrigger value="subscription" className="gap-1.5 text-xs">
            <CreditCard className="w-3.5 h-3.5" /> Subscription
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-1.5 text-xs">
            <Lock className="w-3.5 h-3.5" /> Security
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <OverviewTab agency={agency} />
        </TabsContent>
        <TabsContent value="settings" className="mt-4">
          <SettingsTab agency={agency} onSaved={loadAgency} />
        </TabsContent>
        <TabsContent value="limits" className="mt-4">
          <LimitsTab agency={agency} onSaved={loadAgency} />
        </TabsContent>
        <TabsContent value="products" className="mt-4">
          <ProductsTab agency={agency} />
        </TabsContent>
        <TabsContent value="subscription" className="mt-4">
          <SubscriptionTab agency={agency} onSaved={loadAgency} />
        </TabsContent>
        <TabsContent value="security" className="mt-4">
          <SecurityTab agency={agency} onSaved={loadAgency} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
