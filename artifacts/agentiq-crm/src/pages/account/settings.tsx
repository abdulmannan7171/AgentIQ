import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/lib/api";
import {
  Building2, Camera, Globe, Phone, Mail, MapPin, Clock, Facebook,
  Instagram, Twitter, Linkedin, Youtube, ChevronRight, Save,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TIMEZONES = [
  // Americas
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Phoenix",
  "America/Anchorage",
  "Pacific/Honolulu",
  "America/Toronto",
  "America/Vancouver",
  "America/Mexico_City",
  "America/Sao_Paulo",
  "America/Argentina/Buenos_Aires",
  // Europe
  "Europe/London",
  "Europe/Dublin",
  "Europe/Lisbon",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Amsterdam",
  "Europe/Brussels",
  "Europe/Rome",
  "Europe/Madrid",
  "Europe/Stockholm",
  "Europe/Oslo",
  "Europe/Copenhagen",
  "Europe/Warsaw",
  "Europe/Vienna",
  "Europe/Zurich",
  "Europe/Istanbul",
  // Middle East
  "Asia/Dubai",
  "Asia/Riyadh",
  "Asia/Qatar",
  "Asia/Kuwait",
  "Asia/Bahrain",
  "Asia/Muscat",
  "Asia/Jerusalem",
  "Asia/Beirut",
  "Asia/Baghdad",
  "Asia/Tehran",
  // South Asia
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Dhaka",
  "Asia/Colombo",
  "Asia/Kathmandu",
  "Asia/Kabul",
  // East & Southeast Asia
  "Asia/Singapore",
  "Asia/Kuala_Lumpur",
  "Asia/Bangkok",
  "Asia/Jakarta",
  "Asia/Manila",
  "Asia/Ho_Chi_Minh",
  "Asia/Rangoon",
  "Asia/Phnom_Penh",
  "Asia/Shanghai",
  "Asia/Hong_Kong",
  "Asia/Taipei",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Asia/Ulaanbaatar",
  // Africa
  "Africa/Cairo",
  "Africa/Johannesburg",
  "Africa/Lagos",
  "Africa/Nairobi",
  "Africa/Accra",
  // Pacific
  "Australia/Sydney",
  "Australia/Melbourne",
  "Australia/Perth",
  "Pacific/Auckland",
  "Pacific/Fiji",
];

const CURRENCIES = ["USD", "CAD", "GBP", "EUR", "AUD", "NZD", "PKR", "INR", "BDT", "AED", "SAR", "QAR", "KWD", "BHD", "OMR", "JOD", "LBP", "TRY", "CNY", "JPY", "KRW", "SGD", "MYR", "THB", "IDR", "PHP", "VND", "ZAR", "NGN", "KES", "EGP", "BRL", "MXN"];
const LANGUAGES = ["English (US)", "English (UK)", "Urdu", "Hindi", "Arabic", "Spanish", "French", "German", "Portuguese", "Turkish", "Bengali", "Punjabi", "Malay", "Indonesian", "Thai", "Vietnamese", "Filipino", "Chinese (Simplified)", "Chinese (Traditional)", "Japanese", "Korean", "Persian", "Swahili"];

const COUNTRIES = [
  // Americas
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
  { code: "MX", name: "Mexico" },
  { code: "BR", name: "Brazil" },
  { code: "AR", name: "Argentina" },
  // Europe
  { code: "GB", name: "United Kingdom" },
  { code: "IE", name: "Ireland" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "ES", name: "Spain" },
  { code: "IT", name: "Italy" },
  { code: "NL", name: "Netherlands" },
  { code: "BE", name: "Belgium" },
  { code: "SE", name: "Sweden" },
  { code: "NO", name: "Norway" },
  { code: "DK", name: "Denmark" },
  { code: "FI", name: "Finland" },
  { code: "PL", name: "Poland" },
  { code: "PT", name: "Portugal" },
  { code: "AT", name: "Austria" },
  { code: "CH", name: "Switzerland" },
  { code: "TR", name: "Turkey" },
  // Middle East
  { code: "AE", name: "United Arab Emirates" },
  { code: "SA", name: "Saudi Arabia" },
  { code: "QA", name: "Qatar" },
  { code: "KW", name: "Kuwait" },
  { code: "BH", name: "Bahrain" },
  { code: "OM", name: "Oman" },
  { code: "JO", name: "Jordan" },
  { code: "LB", name: "Lebanon" },
  { code: "IQ", name: "Iraq" },
  { code: "IR", name: "Iran" },
  { code: "IL", name: "Israel" },
  // South Asia
  { code: "PK", name: "Pakistan" },
  { code: "IN", name: "India" },
  { code: "BD", name: "Bangladesh" },
  { code: "LK", name: "Sri Lanka" },
  { code: "NP", name: "Nepal" },
  { code: "AF", name: "Afghanistan" },
  // East & Southeast Asia
  { code: "CN", name: "China" },
  { code: "JP", name: "Japan" },
  { code: "KR", name: "South Korea" },
  { code: "HK", name: "Hong Kong" },
  { code: "TW", name: "Taiwan" },
  { code: "SG", name: "Singapore" },
  { code: "MY", name: "Malaysia" },
  { code: "TH", name: "Thailand" },
  { code: "ID", name: "Indonesia" },
  { code: "PH", name: "Philippines" },
  { code: "VN", name: "Vietnam" },
  { code: "MM", name: "Myanmar" },
  { code: "KH", name: "Cambodia" },
  // Africa
  { code: "EG", name: "Egypt" },
  { code: "ZA", name: "South Africa" },
  { code: "NG", name: "Nigeria" },
  { code: "KE", name: "Kenya" },
  { code: "GH", name: "Ghana" },
  // Pacific
  { code: "AU", name: "Australia" },
  { code: "NZ", name: "New Zealand" },
];

interface AccountProfile {
  name: string;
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

const EMPTY_PROFILE: AccountProfile = {
  name: "",
  email: "",
  phone: "",
  website: "",
  description: "",
  address: "",
  city: "",
  state: "",
  zip: "",
  country: "US",
  timezone: "America/New_York",
  currency: "USD",
  language: "English (US)",
  facebook: "",
  instagram: "",
  twitter: "",
  linkedin: "",
  youtube: "",
};

export function AccountSettings({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<AccountProfile>(EMPTY_PROFILE);

  useEffect(() => {
    setLoading(true);
    apiFetch<Record<string, unknown>>(`/accounts/${accountId}`)
      .then(data => {
        setProfile({
          name: String(data.name ?? ""),
          email: String(data.email ?? ""),
          phone: String(data.phone ?? ""),
          website: String(data.website ?? ""),
          description: String(data.description ?? ""),
          address: String(data.address ?? ""),
          city: String(data.city ?? ""),
          state: String(data.state ?? ""),
          zip: String(data.zip ?? ""),
          country: String(data.country ?? "US"),
          timezone: String(data.timezone ?? "America/New_York"),
          currency: String(data.currency ?? "USD"),
          language: String(data.language ?? "English (US)"),
          facebook: String(data.facebook ?? ""),
          instagram: String(data.instagram ?? ""),
          twitter: String(data.twitter ?? ""),
          linkedin: String(data.linkedin ?? ""),
          youtube: String(data.youtube ?? ""),
        });
      })
      .catch(() => {
        toast({ title: "Failed to load profile", variant: "destructive" });
      })
      .finally(() => setLoading(false));
  }, [accountId]);

  const set = (key: string, val: string) => setProfile(p => ({ ...p, [key]: val }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiFetch(`/accounts/${accountId}`, {
        method: "PATCH",
        body: JSON.stringify(profile),
      });
      toast({ title: "Business profile saved", description: "Your changes have been updated." });
    } catch {
      toast({ title: "Failed to save", description: "Please try again.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setLogoPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  if (loading) {
    return <div className="p-8 text-muted-foreground text-sm">Loading profile...</div>;
  }

  return (
    <div className="max-w-3xl space-y-0">
      {/* Page header */}
      <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-5">
        <span>Settings</span>
        <ChevronRight className="w-3 h-3" />
        <span className="text-gray-700 font-medium">Business Profile</span>
      </div>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Business Profile</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage your business information and public-facing details</p>
        </div>
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          <Save className="w-4 h-4" />
          {saving ? "Saving…" : "Save Changes"}
        </Button>
      </div>

      {/* Logo Section */}
      <Section title="Business Logo" icon={Building2}>
        <div className="flex items-center gap-5">
          <div
            className="w-20 h-20 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 flex items-center justify-center cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-all relative overflow-hidden"
            onClick={() => fileRef.current?.click()}
          >
            {logoPreview ? (
              <img src={logoPreview} alt="Logo" className="w-full h-full object-cover" />
            ) : (
              <div className="flex flex-col items-center gap-1 text-gray-400">
                <Building2 className="w-6 h-6" />
                <span className="text-[9px] font-medium text-center leading-tight">No Logo</span>
              </div>
            )}
            <div className="absolute inset-0 bg-black/0 hover:bg-black/10 transition-colors flex items-center justify-center opacity-0 hover:opacity-100">
              <Camera className="w-5 h-5 text-white" />
            </div>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
          <div>
            <p className="text-sm font-medium text-gray-700">Upload your business logo</p>
            <p className="text-xs text-gray-400 mt-1">PNG, JPG or SVG · Max 2MB · Recommended 512×512px</p>
            <div className="flex gap-2 mt-2">
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => fileRef.current?.click()}>
                Upload Logo
              </Button>
              {logoPreview && (
                <Button size="sm" variant="ghost" className="h-7 text-xs text-red-500 hover:text-red-600" onClick={() => setLogoPreview(null)}>
                  Remove
                </Button>
              )}
            </div>
          </div>
        </div>
      </Section>

      <Separator className="my-5" />

      {/* Business Details */}
      <Section title="Business Details" icon={Building2}>
        <div className="grid grid-cols-1 gap-4">
          <Field label="Business Name" required>
            <Input value={profile.name} onChange={e => set("name", e.target.value)} placeholder="Your business name" />
          </Field>
          <Field label="Business Description">
            <Textarea value={profile.description} onChange={e => set("description", e.target.value)} placeholder="Brief description of your business..." rows={3} className="resize-none" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Business Email" icon={<Mail className="w-3.5 h-3.5 text-gray-400" />} required>
              <Input type="email" value={profile.email} onChange={e => set("email", e.target.value)} placeholder="contact@business.com" />
            </Field>
            <Field label="Business Phone" icon={<Phone className="w-3.5 h-3.5 text-gray-400" />}>
              <Input value={profile.phone} onChange={e => set("phone", e.target.value)} placeholder="+1 (555) 000-0000" />
            </Field>
          </div>
          <Field label="Website" icon={<Globe className="w-3.5 h-3.5 text-gray-400" />}>
            <Input value={profile.website} onChange={e => set("website", e.target.value)} placeholder="https://yourbusiness.com" />
          </Field>
        </div>
      </Section>

      <Separator className="my-5" />

      {/* Address */}
      <Section title="Business Address" icon={MapPin}>
        <div className="grid grid-cols-1 gap-4">
          <Field label="Street Address">
            <Input value={profile.address} onChange={e => set("address", e.target.value)} placeholder="123 Main Street" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="City">
              <Input value={profile.city} onChange={e => set("city", e.target.value)} placeholder="City" />
            </Field>
            <Field label="State / Province">
              <Input value={profile.state} onChange={e => set("state", e.target.value)} placeholder="TX" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="ZIP / Postal Code">
              <Input value={profile.zip} onChange={e => set("zip", e.target.value)} placeholder="00000" />
            </Field>
            <Field label="Country">
              <Select value={profile.country || "US"} onValueChange={v => set("country", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {COUNTRIES.map(c => (
                    <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
        </div>
      </Section>

      <Separator className="my-5" />

      {/* Locale */}
      <Section title="Locale & Format" icon={Clock}>
        <div className="grid grid-cols-1 gap-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Time Zone">
              <Select value={profile.timezone || "America/New_York"} onValueChange={v => set("timezone", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-64">
                  {TIMEZONES.map(tz => (
                    <SelectItem key={tz} value={tz}>{tz.replace(/_/g, " ")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Currency">
              <Select value={profile.currency || "USD"} onValueChange={v => set("currency", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-64">
                  {CURRENCIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Language">
            <Select value={profile.language || "English (US)"} onValueChange={v => set("language", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {LANGUAGES.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
        </div>
      </Section>

      <Separator className="my-5" />

      {/* Social Links */}
      <Section title="Social Profiles" icon={Globe}>
        <p className="text-xs text-gray-500 -mt-1 mb-4">Connect your social media profiles to enhance your business presence</p>
        <div className="grid grid-cols-1 gap-3">
          <SocialField icon={<Facebook className="w-4 h-4 text-[#1877f2]" />} label="Facebook" value={profile.facebook} onChange={v => set("facebook", v)} placeholder="https://facebook.com/yourbusiness" />
          <SocialField icon={<Instagram className="w-4 h-4 text-[#e1306c]" />} label="Instagram" value={profile.instagram} onChange={v => set("instagram", v)} placeholder="https://instagram.com/yourbusiness" />
          <SocialField icon={<Twitter className="w-4 h-4 text-[#1da1f2]" />} label="Twitter / X" value={profile.twitter} onChange={v => set("twitter", v)} placeholder="https://twitter.com/yourbusiness" />
          <SocialField icon={<Linkedin className="w-4 h-4 text-[#0077b5]" />} label="LinkedIn" value={profile.linkedin} onChange={v => set("linkedin", v)} placeholder="https://linkedin.com/company/yourbusiness" />
          <SocialField icon={<Youtube className="w-4 h-4 text-[#ff0000]" />} label="YouTube" value={profile.youtube} onChange={v => set("youtube", v)} placeholder="https://youtube.com/@yourbusiness" />
        </div>
      </Section>

      <div className="pt-4 pb-8 flex justify-end border-t mt-6">
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          <Save className="w-4 h-4" />
          {saving ? "Saving…" : "Save Changes"}
        </Button>
      </div>
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function Section({ title, icon: Icon, children }: { title: string; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Icon className="w-4 h-4 text-gray-400" />
        <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function Field({ label, required, icon, children }: { label: string; required?: boolean; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="flex items-center gap-1.5 text-sm text-gray-600 font-medium">
        {icon}
        {label}
        {required && <span className="text-red-500">*</span>}
      </Label>
      {children}
    </div>
  );
}

function SocialField({ icon, label, value, onChange, placeholder }: {
  icon: React.ReactNode; label: string; value: string; onChange: (v: string) => void; placeholder: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-8 h-8 rounded-lg border bg-white flex items-center justify-center shrink-0 shadow-sm">{icon}</div>
      <div className="flex-1 space-y-0">
        <Label className="text-xs text-gray-500 mb-1 block">{label}</Label>
        <Input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className="h-8 text-xs" />
      </div>
    </div>
  );
}
