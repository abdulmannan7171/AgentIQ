import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLocation, Link } from "wouter";
import { ArrowLeft, ChevronDown, Loader2 } from "lucide-react";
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

const NICHE_TYPE_MAP: Record<string, string> = {
  home_services: "hvac",
  med_spa: "medspa",
  real_estate: "custom",
  dental: "custom",
  restaurant: "custom",
  retail: "custom",
  other: "custom",
};

const TIMEZONE_OPTIONS = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Phoenix",
  "America/Anchorage",
  "Pacific/Honolulu",
  "Europe/London",
  "Europe/Paris",
  "Asia/Tokyo",
  "Asia/Shanghai",
  "Australia/Sydney",
];

const CURRENCY_OPTIONS = ["USD", "EUR", "GBP", "CAD", "AUD", "JPY", "INR"];
const LANGUAGE_OPTIONS = ["en", "es", "fr", "de", "pt", "ja", "zh"];

interface CreateForm {
  name: string;
  niche: string;
  subNiche: string;
  email: string;
  phone: string;
  website: string;
  description: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  timezone: string;
  currency: string;
  language: string;
  facebook: string;
  instagram: string;
  twitter: string;
  linkedin: string;
  youtube: string;
}

const BLANK_FORM: CreateForm = {
  name: "",
  niche: "home_services",
  subNiche: "",
  email: "",
  phone: "",
  website: "",
  description: "",
  address: "",
  city: "",
  state: "",
  zip: "",
  country: "",
  timezone: "",
  currency: "",
  language: "",
  facebook: "",
  instagram: "",
  twitter: "",
  linkedin: "",
  youtube: "",
};

export function CreateAccount() {
  const { agencyId, agency, quota } = useAgency();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [form, setForm] = useState<CreateForm>({ ...BLANK_FORM });
  const [saving, setSaving] = useState(false);
  const [showSocial, setShowSocial] = useState(false);

  // Check quota on mount
  useEffect(() => {
    if (quota && quota.accounts.max !== null && quota.accounts.used >= quota.accounts.max) {
      toast({
        title: "Account limit reached",
        description: `You have reached the maximum of ${quota.accounts.max} accounts. Contact your administrator to increase the limit.`,
        variant: "destructive",
      });
      navigate(`/agency/${agencyId}/manage-accounts`);
    }
  }, [quota, agencyId, navigate, toast]);

  function update<K extends keyof CreateForm>(key: K, value: CreateForm[K]) {
    setForm(f => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!form.name.trim()) {
      toast({ title: "Error", description: "Business name is required.", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const account = await apiFetch<{ id: number }>("/accounts", {
        method: "POST",
        body: JSON.stringify({
          name: form.name.trim(),
          niche: form.niche,
          subNiche: form.subNiche || undefined,
          agencyId,
          agencyBrand: agency?.name ?? "Agency",
          type: NICHE_TYPE_MAP[form.niche] ?? "custom",
          status: "active",
          mrr: 0,
          leadsThisMonth: 0,
          aiHandledPercent: 0,
          email: form.email || undefined,
          phone: form.phone || undefined,
          website: form.website || undefined,
          description: form.description || undefined,
          address: form.address || undefined,
          city: form.city || undefined,
          state: form.state || undefined,
          zip: form.zip || undefined,
          country: form.country || undefined,
          timezone: form.timezone || undefined,
          currency: form.currency || undefined,
          language: form.language || undefined,
          facebook: form.facebook || undefined,
          instagram: form.instagram || undefined,
          twitter: form.twitter || undefined,
          linkedin: form.linkedin || undefined,
          youtube: form.youtube || undefined,
        }),
      });
      toast({ title: "Account created", description: `"${form.name}" has been created successfully.` });
      navigate(`/agency/${agencyId}/manage-accounts/${account.id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to create account.";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href={`/agency/${agencyId}/manage-accounts`}>
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Create Account</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Set up a new client account under your agency.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Basic Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Business Name <span className="text-destructive">*</span></Label>
                <Input
                  placeholder="e.g. Houston HVAC Co."
                  value={form.name}
                  onChange={e => update("name", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Industry / Niche</Label>
                <Select value={form.niche} onValueChange={v => update("niche", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {NICHE_OPTIONS.map(o => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Sub-Niche</Label>
                <Input
                  placeholder="e.g. HVAC Repair, Botox Clinic"
                  value={form.subNiche}
                  onChange={e => update("subNiche", e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Business Email</Label>
                <Input
                  type="email"
                  placeholder="owner@business.com"
                  value={form.email}
                  onChange={e => update("email", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Phone Number</Label>
                <Input
                  placeholder="+1 (555) 000-0000"
                  value={form.phone}
                  onChange={e => update("phone", e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Business Details */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Business Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Website</Label>
                <Input
                  placeholder="https://www.example.com"
                  value={form.website}
                  onChange={e => update("website", e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                placeholder="Brief description of the business..."
                rows={3}
                value={form.description}
                onChange={e => update("description", e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Address</Label>
                <Input
                  placeholder="123 Main St"
                  value={form.address}
                  onChange={e => update("address", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>City</Label>
                <Input
                  placeholder="Houston"
                  value={form.city}
                  onChange={e => update("city", e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label>State</Label>
                <Input
                  placeholder="TX"
                  value={form.state}
                  onChange={e => update("state", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>ZIP Code</Label>
                <Input
                  placeholder="77001"
                  value={form.zip}
                  onChange={e => update("zip", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Country</Label>
                <Input
                  placeholder="US"
                  value={form.country}
                  onChange={e => update("country", e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Configuration</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label>Timezone</Label>
                <Select value={form.timezone || "none"} onValueChange={v => update("timezone", v === "none" ? "" : v)}>
                  <SelectTrigger><SelectValue placeholder="Select timezone" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Not set</SelectItem>
                    {TIMEZONE_OPTIONS.map(tz => (
                      <SelectItem key={tz} value={tz}>{tz.replace(/_/g, " ")}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Currency</Label>
                <Select value={form.currency || "none"} onValueChange={v => update("currency", v === "none" ? "" : v)}>
                  <SelectTrigger><SelectValue placeholder="Select currency" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Not set</SelectItem>
                    {CURRENCY_OPTIONS.map(c => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Language</Label>
                <Select value={form.language || "none"} onValueChange={v => update("language", v === "none" ? "" : v)}>
                  <SelectTrigger><SelectValue placeholder="Select language" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Not set</SelectItem>
                    {LANGUAGE_OPTIONS.map(l => (
                      <SelectItem key={l} value={l}>{l.toUpperCase()}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Social Links (collapsible) */}
        <Card>
          <button
            type="button"
            className="w-full flex items-center justify-between px-6 py-4"
            onClick={() => setShowSocial(s => !s)}
          >
            <span className="text-base font-semibold">Social Links</span>
            <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${showSocial ? "rotate-180" : ""}`} />
          </button>
          {showSocial && (
            <CardContent className="pt-0 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Facebook</Label>
                  <Input placeholder="https://facebook.com/..." value={form.facebook} onChange={e => update("facebook", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Instagram</Label>
                  <Input placeholder="https://instagram.com/..." value={form.instagram} onChange={e => update("instagram", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Twitter / X</Label>
                  <Input placeholder="https://x.com/..." value={form.twitter} onChange={e => update("twitter", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>LinkedIn</Label>
                  <Input placeholder="https://linkedin.com/..." value={form.linkedin} onChange={e => update("linkedin", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>YouTube</Label>
                  <Input placeholder="https://youtube.com/..." value={form.youtube} onChange={e => update("youtube", e.target.value)} />
                </div>
              </div>
            </CardContent>
          )}
        </Card>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pb-6">
          <Link href={`/agency/${agencyId}/manage-accounts`}>
            <Button type="button" variant="outline">Cancel</Button>
          </Link>
          <Button type="submit" disabled={saving} className="min-w-32">
            {saving ? <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Creating...</> : "Create Account"}
          </Button>
        </div>
      </form>
    </div>
  );
}
