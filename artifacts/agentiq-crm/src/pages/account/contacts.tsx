import { useState, useEffect, useMemo, useCallback } from "react";
import { useLocation } from "wouter";
import { formatDistanceToNow, format } from "date-fns";
import {
  Users, Plus, Search, SlidersHorizontal, Download, Upload, Trash2,
  Tag, Mail, Phone, MapPin, Globe, X, ChevronDown, ChevronRight,
  Star, Flame, Thermometer, Snowflake, MoreHorizontal, Check,
  User, Building2, Filter, BookmarkPlus, RefreshCw, ArrowUpDown,
  AlertCircle, Pencil, Save, ExternalLink, CircleDot, Calendar,
  Zap, GitBranch, CheckCircle2, Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tabs, TabsList, TabsTrigger,
} from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

// ─── API helper ───────────────────────────────────────────────────────────────
const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
async function apiFetch<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    headers: { "Content-Type": "application/json", ...opts?.headers },
    ...opts,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// ─── Types ────────────────────────────────────────────────────────────────────
interface Contact {
  id: number;
  accountId: number;
  firstName: string | null;
  lastName: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  businessName: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  postalCode: string | null;
  timezone: string | null;
  dateOfBirth: string | null;
  score: string;
  source: string | null;
  notes: string | null;
  tags: string[];
  customFieldValues: Record<string, unknown>;
  membershipStatus: string | null;
  lastContact: string;
  createdAt: string;
}

interface SmartList {
  id: number;
  name: string;
  filters: FilterRule[];
}

interface FilterRule {
  field: string;
  operator: string;
  value: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────
const SCORE_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  hot:  { label: "Hot",  color: "bg-red-100 text-red-700 border-red-200",    icon: Flame },
  warm: { label: "Warm", color: "bg-amber-100 text-amber-700 border-amber-200", icon: Thermometer },
  cool: { label: "Cool", color: "bg-blue-100 text-blue-700 border-blue-200",  icon: Snowflake },
};

const SOURCES = ["Facebook", "Instagram", "Google", "Referral", "Website", "API", "Manual", "Funnel", "Other"];
const OPERATORS = ["equals","not_equals","contains","not_contains","is_empty","not_empty","greater_than","less_than"];

const FILTER_FIELDS = [
  { value: "name", label: "Name", group: "Basic Info" },
  { value: "email", label: "Email", group: "Basic Info" },
  { value: "phone", label: "Phone", group: "Basic Info" },
  { value: "businessName", label: "Business Name", group: "Basic Info" },
  { value: "city", label: "City", group: "Basic Info" },
  { value: "state", label: "State", group: "Basic Info" },
  { value: "country", label: "Country", group: "Basic Info" },
  { value: "source", label: "Source", group: "Basic Info" },
  { value: "tags", label: "Tags", group: "Tags" },
  { value: "score", label: "Lead Score", group: "Lead" },
  { value: "createdAt", label: "Created Date", group: "Dates" },
  { value: "lastContact", label: "Last Activity", group: "Dates" },
];

// ─── Contact Avatar ───────────────────────────────────────────────────────────
function ContactAvatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const initials = name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();
  const colors = ["bg-blue-500", "bg-purple-500", "bg-green-500", "bg-orange-500", "bg-pink-500", "bg-indigo-500"];
  const color = colors[name.charCodeAt(0) % colors.length];
  const sz = size === "sm" ? "w-7 h-7 text-[10px]" : size === "lg" ? "w-12 h-12 text-base" : "w-9 h-9 text-xs";
  return (
    <div className={cn("rounded-full flex items-center justify-center font-bold text-white shrink-0", color, sz)}>
      {initials}
    </div>
  );
}

// ─── Score Badge ──────────────────────────────────────────────────────────────
function ScoreBadge({ score }: { score: string }) {
  const cfg = SCORE_CONFIG[score] ?? SCORE_CONFIG.cool;
  const Icon = cfg.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border", cfg.color)}>
      <Icon className="w-3 h-3" /> {cfg.label}
    </span>
  );
}

// ─── Advanced Filters Panel ───────────────────────────────────────────────────
function AdvancedFiltersPanel({
  filters, onChange, onClose, onSaveSmartList,
}: {
  filters: FilterRule[];
  onChange: (f: FilterRule[]) => void;
  onClose: () => void;
  onSaveSmartList: (name: string, filters: FilterRule[]) => void;
}) {
  const [smartListName, setSmartListName] = useState("");
  const [showSave, setShowSave] = useState(false);

  function addFilter() {
    onChange([...filters, { field: "name", operator: "contains", value: "" }]);
  }
  function updateFilter(i: number, partial: Partial<FilterRule>) {
    const next = filters.map((f, j) => j === i ? { ...f, ...partial } : f);
    onChange(next);
  }
  function removeFilter(i: number) {
    onChange(filters.filter((_, j) => j !== i));
  }

  return (
    <div className="w-80 border-l border-gray-200 bg-white flex flex-col shadow-lg z-20 shrink-0">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-semibold">Advanced Filters</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowSave(s => !s)}
            className="text-xs text-blue-600 hover:text-blue-800 px-2 py-1 rounded hover:bg-blue-50"
          >
            Save as Smart List
          </button>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100 text-gray-400">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showSave && (
        <div className="px-4 py-3 border-b border-gray-100 bg-blue-50">
          <div className="text-xs font-semibold text-gray-600 mb-1.5">Smart List Name</div>
          <div className="flex gap-2">
            <Input
              className="h-7 text-xs"
              placeholder="e.g. Hot Facebook Leads"
              value={smartListName}
              onChange={e => setSmartListName(e.target.value)}
            />
            <Button
              size="sm"
              className="h-7 text-xs px-2"
              onClick={() => {
                if (smartListName.trim()) {
                  onSaveSmartList(smartListName.trim(), filters);
                  setSmartListName("");
                  setShowSave(false);
                }
              }}
            >
              Save
            </Button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {filters.length === 0 && (
          <div className="text-center py-8 text-gray-400 text-sm">
            No filters applied. Click "Add Filter" to start segmenting.
          </div>
        )}
        {filters.map((f, i) => (
          <div key={i} className="p-3 rounded-lg border border-gray-200 bg-gray-50 space-y-2">
            <div className="flex items-center justify-between">
              {i > 0 && (
                <span className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">AND</span>
              )}
              <button onClick={() => removeFilter(i)} className="ml-auto p-0.5 text-gray-300 hover:text-red-400">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <Select value={f.field} onValueChange={v => updateFilter(i, { field: v })}>
              <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {FILTER_FIELDS.map(ff => (
                  <SelectItem key={ff.value} value={ff.value}>{ff.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={f.operator} onValueChange={v => updateFilter(i, { operator: v })}>
              <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="contains">Contains</SelectItem>
                <SelectItem value="not_contains">Does Not Contain</SelectItem>
                <SelectItem value="equals">Equals</SelectItem>
                <SelectItem value="not_equals">Not Equals</SelectItem>
                <SelectItem value="is_empty">Is Empty</SelectItem>
                <SelectItem value="not_empty">Is Not Empty</SelectItem>
                <SelectItem value="greater_than">Greater Than</SelectItem>
                <SelectItem value="less_than">Less Than</SelectItem>
              </SelectContent>
            </Select>
            {!["is_empty", "not_empty"].includes(f.operator) && (
              <Input
                className="h-7 text-xs"
                placeholder="Value"
                value={f.value}
                onChange={e => updateFilter(i, { value: e.target.value })}
              />
            )}
          </div>
        ))}
      </div>

      <div className="p-4 border-t border-gray-100 space-y-2">
        <Button variant="outline" className="w-full h-8 text-xs gap-1.5" onClick={addFilter}>
          <Plus className="w-3.5 h-3.5" /> Add Filter
        </Button>
        <Button
          variant="ghost"
          className="w-full h-8 text-xs text-gray-400"
          onClick={() => onChange([])}
        >
          Clear All Filters
        </Button>
      </div>
    </div>
  );
}

// ─── Contact Detail Sheet ─────────────────────────────────────────────────────
function ContactDetailSheet({
  contact,
  accountId,
  onClose,
  onUpdate,
  onDelete,
}: {
  contact: Contact | null;
  accountId: number;
  onClose: () => void;
  onUpdate: (updated: Contact) => void;
  onDelete: (id: number) => void;
}) {
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Partial<Contact>>({});
  const [saving, setSaving] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [activeTab, setActiveTab] = useState("info");

  useEffect(() => {
    if (contact) { setForm(contact); setEditing(false); setActiveTab("info"); }
  }, [contact?.id]);

  async function handleSave() {
    if (!contact) return;
    setSaving(true);
    try {
      const updated = await apiFetch<Contact>(`/accounts/${accountId}/contacts/${contact.id}`, {
        method: "PATCH",
        body: JSON.stringify(form),
      });
      onUpdate(updated);
      setEditing(false);
      toast({ title: "Contact updated" });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!contact) return;
    if (!confirm("Delete this contact permanently?")) return;
    try {
      await apiFetch(`/accounts/${accountId}/contacts/${contact.id}`, { method: "DELETE" });
      onDelete(contact.id);
      onClose();
      toast({ title: "Contact deleted" });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  }

  function addTag() {
    const tag = tagInput.trim();
    if (!tag || form.tags?.includes(tag)) return;
    setForm(f => ({ ...f, tags: [...(f.tags ?? []), tag] }));
    setTagInput("");
  }

  function removeTag(tag: string) {
    setForm(f => ({ ...f, tags: (f.tags ?? []).filter(t => t !== tag) }));
  }

  if (!contact) return null;

  const field = (key: keyof Contact) =>
    editing ? (
      <Input
        className="h-7 text-sm"
        value={(form[key] as string) ?? ""}
        onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
      />
    ) : (
      <span className="text-sm text-gray-700">{(contact[key] as string) || <span className="text-gray-300 italic">—</span>}</span>
    );

  return (
    <Sheet open={!!contact} onOpenChange={open => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-xl p-0 flex flex-col gap-0 overflow-hidden" side="right">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-gray-100 bg-white shrink-0">
          <div className="flex items-start gap-4">
            <ContactAvatar name={contact.name} size="lg" />
            <div className="flex-1 min-w-0">
              {editing ? (
                <div className="flex gap-2">
                  <Input
                    className="h-8 text-base font-semibold"
                    value={form.firstName ?? ""}
                    placeholder="First"
                    onChange={e => setForm(f => ({ ...f, firstName: e.target.value, name: `${e.target.value} ${f.lastName ?? ""}`.trim() }))}
                  />
                  <Input
                    className="h-8 text-base font-semibold"
                    value={form.lastName ?? ""}
                    placeholder="Last"
                    onChange={e => setForm(f => ({ ...f, lastName: e.target.value, name: `${f.firstName ?? ""} ${e.target.value}`.trim() }))}
                  />
                </div>
              ) : (
                <h2 className="text-lg font-bold text-gray-900 truncate">{contact.name}</h2>
              )}
              <div className="flex items-center gap-2 mt-1">
                {editing ? (
                  <Select value={form.score ?? "cool"} onValueChange={v => setForm(f => ({ ...f, score: v }))}>
                    <SelectTrigger className="h-6 w-28 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hot">Hot</SelectItem>
                      <SelectItem value="warm">Warm</SelectItem>
                      <SelectItem value="cool">Cool</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <ScoreBadge score={contact.score} />
                )}
                {contact.source && (
                  <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{contact.source}</span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {editing ? (
                <>
                  <Button size="sm" variant="ghost" onClick={() => { setForm(contact); setEditing(false); }} className="h-8 text-xs">Cancel</Button>
                  <Button size="sm" onClick={handleSave} disabled={saving} className="h-8 text-xs">
                    {saving ? "Saving..." : "Save"}
                  </Button>
                </>
              ) : (
                <>
                  <Button size="sm" variant="outline" onClick={() => setEditing(true)} className="h-8 text-xs gap-1.5">
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="sm" variant="ghost" className="h-8 w-8 p-0"><MoreHorizontal className="w-4 h-4" /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem className="text-red-600" onClick={handleDelete}>
                        <Trash2 className="w-4 h-4 mr-2" /> Delete Contact
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              )}
            </div>
          </div>

          {/* Quick action buttons */}
          {!editing && (
            <div className="flex gap-2 mt-4">
              {contact.email && (
                <a href={`mailto:${contact.email}`} className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                  <Mail className="w-3.5 h-3.5 text-gray-400" /> Email
                </a>
              )}
              {contact.phone && (
                <a href={`tel:${contact.phone}`} className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                  <Phone className="w-3.5 h-3.5 text-gray-400" /> Call
                </a>
              )}
              <button className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                <CircleDot className="w-3.5 h-3.5 text-gray-400" /> SMS
              </button>
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-100 px-6 bg-white shrink-0">
          <div className="flex gap-4">
            {["info", "tags", "notes", "activity"].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "py-2.5 text-sm font-medium capitalize border-b-2 transition-colors",
                  activeTab === tab
                    ? "border-blue-600 text-blue-700"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                )}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Tab content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">

          {/* ── Info Tab ── */}
          {activeTab === "info" && (
            <div className="space-y-5">
              <Section title="Contact Info">
                <FieldRow icon={<Mail className="w-3.5 h-3.5" />} label="Email">{field("email")}</FieldRow>
                <FieldRow icon={<Phone className="w-3.5 h-3.5" />} label="Phone">{field("phone")}</FieldRow>
                <FieldRow icon={<Building2 className="w-3.5 h-3.5" />} label="Business">{field("businessName")}</FieldRow>
                <FieldRow icon={<Globe className="w-3.5 h-3.5" />} label="Website">{field("website")}</FieldRow>
              </Section>

              <Section title="Location">
                <FieldRow icon={<MapPin className="w-3.5 h-3.5" />} label="Address">{field("address")}</FieldRow>
                <FieldRow label="City">{field("city")}</FieldRow>
                <FieldRow label="State">{field("state")}</FieldRow>
                <FieldRow label="Country">{field("country")}</FieldRow>
                <FieldRow label="Postal Code">{field("postalCode")}</FieldRow>
                <FieldRow label="Timezone">{field("timezone")}</FieldRow>
              </Section>

              <Section title="Additional">
                <FieldRow icon={<Calendar className="w-3.5 h-3.5" />} label="Date of Birth">{field("dateOfBirth")}</FieldRow>
                <FieldRow label="Source">
                  {editing ? (
                    <Select value={form.source ?? "none"} onValueChange={v => setForm(f => ({ ...f, source: v === "none" ? null : v }))}>
                      <SelectTrigger className="h-7 text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {SOURCES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  ) : (
                    <span className="text-sm text-gray-700">{contact.source || <span className="text-gray-300 italic">—</span>}</span>
                  )}
                </FieldRow>
                <FieldRow label="Created">{<span className="text-sm text-gray-500">{format(new Date(contact.createdAt), "MMM d, yyyy")}</span>}</FieldRow>
                <FieldRow label="Last Contact">{<span className="text-sm text-gray-500">{formatDistanceToNow(new Date(contact.lastContact), { addSuffix: true })}</span>}</FieldRow>
              </Section>

              {/* Unique identifiers */}
              <Section title="Unique Identifiers">
                <FieldRow label="Contact ID">
                  <span className="text-xs font-mono text-gray-400 bg-gray-50 px-2 py-0.5 rounded">{contact.id}</span>
                </FieldRow>
                <FieldRow label="Merge Tag">
                  <span className="text-xs font-mono text-gray-400">{"{{contact.id}}"}</span>
                </FieldRow>
              </Section>
            </div>
          )}

          {/* ── Tags Tab ── */}
          {activeTab === "tags" && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Current Tags</div>
                <div className="flex flex-wrap gap-2 min-h-[40px]">
                  {(editing ? form.tags : contact.tags)?.map(tag => (
                    <span key={tag} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-medium">
                      {tag}
                      {editing && (
                        <button onClick={() => removeTag(tag)} className="ml-0.5 hover:text-red-500 transition-colors">
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                  {((editing ? form.tags : contact.tags) ?? []).length === 0 && (
                    <span className="text-sm text-gray-400 italic">No tags yet.</span>
                  )}
                </div>
              </div>
              {editing && (
                <div>
                  <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Add Tag</div>
                  <div className="flex gap-2">
                    <Input
                      className="h-8 text-sm"
                      placeholder="Type a tag and press Enter"
                      value={tagInput}
                      onChange={e => setTagInput(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addTag())}
                    />
                    <Button size="sm" variant="outline" onClick={addTag} className="h-8">Add</Button>
                  </div>
                </div>
              )}
              {!editing && (
                <Button size="sm" variant="outline" onClick={() => setEditing(true)} className="gap-1.5 text-xs">
                  <Tag className="w-3.5 h-3.5" /> Manage Tags
                </Button>
              )}
            </div>
          )}

          {/* ── Notes Tab ── */}
          {activeTab === "notes" && (
            <div className="space-y-3">
              <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Notes</div>
              {editing ? (
                <Textarea
                  rows={8}
                  className="text-sm resize-none"
                  placeholder="Add notes about this contact..."
                  value={form.notes ?? ""}
                  onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                />
              ) : (
                <div className="text-sm text-gray-700 whitespace-pre-wrap min-h-[80px]">
                  {contact.notes || <span className="text-gray-400 italic">No notes yet. Click Edit to add notes.</span>}
                </div>
              )}
              {!editing && (
                <Button size="sm" variant="outline" onClick={() => setEditing(true)} className="gap-1.5 text-xs">
                  <Pencil className="w-3.5 h-3.5" /> Edit Notes
                </Button>
              )}
            </div>
          )}

          {/* ── Activity Tab ── */}
          {activeTab === "activity" && (
            <div className="space-y-3">
              <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Activity Timeline</div>
              <div className="space-y-3">
                {[
                  { icon: <User className="w-3.5 h-3.5" />, text: "Contact created", time: contact.createdAt, color: "bg-green-100 text-green-600" },
                  { icon: <Tag className="w-3.5 h-3.5" />, text: `Tags: ${contact.tags.join(", ") || "none"}`, time: contact.lastContact, color: "bg-blue-100 text-blue-600" },
                ].map((item, i) => (
                  <div key={i} className="flex gap-3 items-start">
                    <div className={cn("w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5", item.color)}>
                      {item.icon}
                    </div>
                    <div className="flex-1">
                      <div className="text-sm text-gray-700">{item.text}</div>
                      <div className="text-xs text-gray-400 mt-0.5">{formatDistanceToNow(new Date(item.time), { addSuffix: true })}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2">{title}</div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function FieldRow({ label, icon, children }: { label: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex items-center gap-1.5 w-28 shrink-0 pt-0.5">
        {icon && <span className="text-gray-400">{icon}</span>}
        <span className="text-xs text-gray-400">{label}</span>
      </div>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}

// ─── Create Contact Dialog ────────────────────────────────────────────────────
function CreateContactDialog({
  accountId,
  onCreated,
  onClose,
}: {
  accountId: number;
  onCreated: (c: Contact) => void;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    firstName: "", lastName: "", email: "", phone: "", businessName: "",
    address: "", city: "", state: "", country: "", source: "", score: "cool", notes: "",
  });
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  async function handleCreate() {
    if (!form.firstName.trim() && !form.lastName.trim() && !form.email.trim()) {
      toast({ title: "Name or Email required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const name = `${form.firstName} ${form.lastName}`.trim() || form.email;
      const contact = await apiFetch<Contact>(`/accounts/${accountId}/contacts`, {
        method: "POST",
        body: JSON.stringify({ ...form, name }),
      });
      onCreated(contact);
      toast({ title: "Contact created" });
      onClose();
    } catch (e: any) {
      if (e.message?.includes("already exists")) {
        toast({ title: "Duplicate contact", description: "A contact with this email or phone already exists.", variant: "destructive" });
      } else {
        toast({ title: "Error", description: e.message, variant: "destructive" });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open onOpenChange={open => !open && onClose()}>
      <SheetContent className="w-[540px] sm:max-w-none flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <SheetTitle>Create Contact</SheetTitle>
        </SheetHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="space-y-1">
            <Label className="text-xs">First Name</Label>
            <Input placeholder="Jane" value={form.firstName} onChange={e => set("firstName", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Last Name</Label>
            <Input placeholder="Smith" value={form.lastName} onChange={e => set("lastName", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Email</Label>
            <Input type="email" placeholder="jane@example.com" value={form.email} onChange={e => set("email", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Phone</Label>
            <Input placeholder="+1 555 000 0000" value={form.phone} onChange={e => set("phone", e.target.value)} />
          </div>
          <div className="col-span-2 space-y-1">
            <Label className="text-xs">Business Name</Label>
            <Input placeholder="ACME Corp" value={form.businessName} onChange={e => set("businessName", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Lead Score</Label>
            <Select value={form.score} onValueChange={v => set("score", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="hot">Hot</SelectItem>
                <SelectItem value="warm">Warm</SelectItem>
                <SelectItem value="cool">Cool</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Source</Label>
            <Select value={form.source || "none"} onValueChange={v => set("source", v === "none" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="Select source" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {SOURCES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">City</Label>
            <Input placeholder="New York" value={form.city} onChange={e => set("city", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">State</Label>
            <Input placeholder="NY" value={form.state} onChange={e => set("state", e.target.value)} />
          </div>
          <div className="col-span-2 space-y-1">
            <Label className="text-xs">Notes</Label>
            <Textarea rows={2} placeholder="Any notes..." value={form.notes} onChange={e => set("notes", e.target.value)} className="resize-none" />
          </div>
        </div>
        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleCreate} disabled={saving}>{saving ? "Creating..." : "Create Contact"}</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── Bulk Action Bar ──────────────────────────────────────────────────────────
interface Flow {
  id: number;
  name: string;
  isActive: boolean;
  description?: string;
}

function BulkActionBar({
  count,
  accountId,
  selectedIds,
  onDone,
  onClear,
}: {
  count: number;
  accountId: number;
  selectedIds: number[];
  onDone: () => void;
  onClear: () => void;
}) {
  const { toast } = useToast();
  const [tagDialog, setTagDialog] = useState<"add" | "remove" | null>(null);
  const [tagInput, setTagInput] = useState("");
  const [flowDialog, setFlowDialog] = useState(false);
  const [flows, setFlows] = useState<Flow[]>([]);
  const [flowsLoading, setFlowsLoading] = useState(false);
  const [selectedFlowId, setSelectedFlowId] = useState<number | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollResult, setEnrollResult] = useState<{ enrolled: number; queued: number } | null>(null);

  async function bulk(action: string, payload?: Record<string, unknown>) {
    try {
      await apiFetch(`/accounts/${accountId}/contacts/bulk`, {
        method: "POST",
        body: JSON.stringify({ action, contactIds: selectedIds, payload }),
      });
      toast({ title: `Done — ${count} contacts updated` });
      onDone();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  }

  async function openFlowDialog() {
    setFlowDialog(true);
    setSelectedFlowId(null);
    setEnrollResult(null);
    setFlowsLoading(true);
    try {
      const data = await apiFetch<Flow[]>(`/accounts/${accountId}/flows`);
      setFlows(data);
    } catch {
      setFlows([]);
    } finally {
      setFlowsLoading(false);
    }
  }

  async function enrollInFlow() {
    if (!selectedFlowId) return;
    setEnrolling(true);
    try {
      const result = await apiFetch<{ enrolled: number; results: Array<{ status: string }> }>(
        `/flows/${selectedFlowId}/enroll`,
        { method: "POST", body: JSON.stringify({ contactIds: selectedIds }) }
      );
      const queued = result.results.filter(r => r.status === "queued").length;
      setEnrollResult({ enrolled: result.enrolled, queued });
    } catch (e: any) {
      toast({ title: "Enrollment failed", description: e.message, variant: "destructive" });
      setFlowDialog(false);
    } finally {
      setEnrolling(false);
    }
  }

  function closeFlowDialog() {
    setFlowDialog(false);
    setSelectedFlowId(null);
    setEnrollResult(null);
    if (enrollResult) onDone();
  }

  return (
    <>
      <div className="flex items-center gap-3 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg shadow-sm">
        <Check className="w-4 h-4" />
        <span>{count} selected</span>
        <div className="h-4 w-px bg-blue-500 mx-1" />
        <button onClick={() => setTagDialog("add")} className="flex items-center gap-1.5 px-2.5 py-1 rounded hover:bg-blue-500 text-xs transition-colors">
          <Tag className="w-3.5 h-3.5" /> Add Tag
        </button>
        <button onClick={() => setTagDialog("remove")} className="flex items-center gap-1.5 px-2.5 py-1 rounded hover:bg-blue-500 text-xs transition-colors">
          <Tag className="w-3.5 h-3.5" /> Remove Tag
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-1.5 px-2.5 py-1 rounded hover:bg-blue-500 text-xs transition-colors">
              <Star className="w-3.5 h-3.5" /> Set Score <ChevronDown className="w-3 h-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={() => bulk("update_score", { score: "hot" })}>
              <Flame className="w-4 h-4 mr-2 text-red-500" /> Hot
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => bulk("update_score", { score: "warm" })}>
              <Thermometer className="w-4 h-4 mr-2 text-amber-500" /> Warm
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => bulk("update_score", { score: "cool" })}>
              <Snowflake className="w-4 h-4 mr-2 text-blue-500" /> Cool
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <button
          onClick={openFlowDialog}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded hover:bg-blue-500 text-xs transition-colors"
        >
          <Zap className="w-3.5 h-3.5" /> Add to Workflow
        </button>
        <div className="h-4 w-px bg-blue-500 mx-1" />
        <button
          onClick={() => { if (confirm(`Delete ${count} contacts?`)) bulk("delete"); }}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded hover:bg-red-600 text-xs transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" /> Delete
        </button>
        <button onClick={onClear} className="ml-auto p-1 rounded hover:bg-blue-500">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* ── Add to Workflow dialog ── */}
      {flowDialog && (
        <Sheet open onOpenChange={open => !open && closeFlowDialog()}>
          <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
            <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
              <SheetTitle className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-blue-500" />
                Add to Workflow
              </SheetTitle>
            </SheetHeader>

            {enrollResult ? (
              /* Success state */
              <div className="py-6 flex flex-col items-center gap-3 text-center">
                <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <div className="text-base font-semibold text-gray-900">
                    {enrollResult.enrolled} contact{enrollResult.enrolled !== 1 ? "s" : ""} enrolled
                  </div>
                  <div className="text-sm text-gray-500 mt-1">
                    {enrollResult.queued > 0
                      ? `${enrollResult.enrolled - enrollResult.queued} ran immediately · ${enrollResult.queued} queued for later steps`
                      : "All steps completed immediately"}
                  </div>
                </div>
              </div>
            ) : (
              /* Flow picker */
              <div className="py-2 space-y-3">
                <p className="text-sm text-gray-500">
                  Select a workflow to enroll <strong>{count} contact{count !== 1 ? "s" : ""}</strong> into. The workflow will run from its first step.
                </p>

                {flowsLoading ? (
                  <div className="flex items-center justify-center py-8 gap-2 text-gray-400 text-sm">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading workflows...
                  </div>
                ) : flows.length === 0 ? (
                  <div className="py-8 text-center text-sm text-gray-400">
                    No workflows found for this account. Create one in the Flows section first.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {flows.map(flow => (
                      <button
                        key={flow.id}
                        onClick={() => setSelectedFlowId(flow.id)}
                        className={cn(
                          "w-full flex items-start gap-3 p-3 rounded-lg border text-left transition-all",
                          selectedFlowId === flow.id
                            ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500"
                            : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                        )}
                      >
                        <div className={cn(
                          "w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5",
                          flow.isActive ? "bg-blue-100 text-blue-600" : "bg-gray-100 text-gray-400"
                        )}>
                          <Zap className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-gray-900 truncate">{flow.name}</span>
                            <span className={cn(
                              "text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full shrink-0",
                              flow.isActive
                                ? "bg-green-100 text-green-700"
                                : "bg-gray-100 text-gray-400"
                            )}>
                              {flow.isActive ? "Active" : "Inactive"}
                            </span>
                          </div>
                          {flow.description && (
                            <div className="text-xs text-gray-400 truncate mt-0.5">{flow.description}</div>
                          )}
                        </div>
                        {selectedFlowId === flow.id && (
                          <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-1" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
              {enrollResult ? (
                <Button onClick={closeFlowDialog}>Done</Button>
              ) : (
                <>
                  <Button variant="outline" onClick={closeFlowDialog}>Cancel</Button>
                  <Button
                    onClick={enrollInFlow}
                    disabled={!selectedFlowId || enrolling}
                    className="gap-1.5"
                  >
                    {enrolling ? (
                      <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Enrolling...</>
                    ) : (
                      <><Zap className="w-3.5 h-3.5" /> Enroll {count} Contact{count !== 1 ? "s" : ""}</>
                    )}
                  </Button>
                </>
              )}
            </div>
          </SheetContent>
        </Sheet>
      )}

      {/* ── Tag dialog ── */}
      {tagDialog && (
        <Sheet open onOpenChange={() => setTagDialog(null)}>
          <SheetContent className="w-[400px] sm:max-w-none flex flex-col p-0">
            <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
              <SheetTitle>{tagDialog === "add" ? "Add Tag to" : "Remove Tag from"} {count} contacts</SheetTitle>
            </SheetHeader>
            <div className="py-2 space-y-1.5">
              <Label className="text-xs">Tag</Label>
              <Input
                placeholder="e.g. Hot Lead"
                value={tagInput}
                onChange={e => setTagInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter") {
                    bulk(tagDialog === "add" ? "add_tags" : "remove_tags", { tags: [tagInput.trim()] });
                    setTagDialog(null);
                    setTagInput("");
                  }
                }}
              />
            </div>
            <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
              <Button variant="outline" onClick={() => setTagDialog(null)}>Cancel</Button>
              <Button onClick={() => {
                bulk(tagDialog === "add" ? "add_tags" : "remove_tags", { tags: [tagInput.trim()] });
                setTagDialog(null);
                setTagInput("");
              }}>Apply</Button>
            </div>
          </SheetContent>
        </Sheet>
      )}
    </>
  );
}

// ─── Apply client-side filter rules ──────────────────────────────────────────
function applyFilters(contacts: Contact[], filters: FilterRule[]): Contact[] {
  if (!filters.length) return contacts;
  return contacts.filter(c =>
    filters.every(f => {
      const raw = (c as any)[f.field];
      const val = Array.isArray(raw) ? raw.join(", ") : String(raw ?? "");
      const fv = f.value ?? "";
      switch (f.operator) {
        case "contains":     return val.toLowerCase().includes(fv.toLowerCase());
        case "not_contains": return !val.toLowerCase().includes(fv.toLowerCase());
        case "equals":       return val.toLowerCase() === fv.toLowerCase();
        case "not_equals":   return val.toLowerCase() !== fv.toLowerCase();
        case "is_empty":     return !val.trim();
        case "not_empty":    return !!val.trim();
        case "greater_than": return parseFloat(val) > parseFloat(fv);
        case "less_than":    return parseFloat(val) < parseFloat(fv);
        default: return true;
      }
    })
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export function AccountContacts({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [smartLists, setSmartLists] = useState<SmartList[]>([]);
  const [loading, setLoading] = useState(true);

  // UI state
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<FilterRule[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [activeSmartList, setActiveSmartList] = useState<number | "all">("all");
  const [showCreate, setShowCreate] = useState(false);
  const [scoreFilter, setScoreFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");

  // Load data
  async function loadContacts() {
    const data = await apiFetch<Contact[]>(`/accounts/${accountId}/contacts`);
    setContacts(data);
  }
  async function loadSmartLists() {
    const data = await apiFetch<SmartList[]>(`/accounts/${accountId}/smart-lists`);
    setSmartLists(data);
  }

  useEffect(() => {
    setLoading(true);
    Promise.all([loadContacts(), loadSmartLists()]).finally(() => setLoading(false));
  }, [accountId]);

  // Apply active smart list's filters
  const activeFilters = useMemo(() => {
    if (activeSmartList === "all") return filters;
    const sl = smartLists.find(l => l.id === activeSmartList);
    return sl ? sl.filters : filters;
  }, [activeSmartList, smartLists, filters]);

  // Filtered contacts
  const filtered = useMemo(() => {
    let list = contacts;
    if (search.trim()) {
      const s = search.toLowerCase();
      list = list.filter(c =>
        c.name?.toLowerCase().includes(s) ||
        c.email?.toLowerCase().includes(s) ||
        c.phone?.toLowerCase().includes(s) ||
        c.businessName?.toLowerCase().includes(s)
      );
    }
    if (scoreFilter !== "all") list = list.filter(c => c.score === scoreFilter);
    if (sourceFilter !== "all") list = list.filter(c => c.source === sourceFilter);
    list = applyFilters(list, activeFilters);
    return list;
  }, [contacts, search, scoreFilter, sourceFilter, activeFilters]);

  // Stats
  const stats = useMemo(() => ({
    total: contacts.length,
    hot: contacts.filter(c => c.score === "hot").length,
    warm: contacts.filter(c => c.score === "warm").length,
    thisMonth: contacts.filter(c => {
      const d = new Date(c.createdAt);
      const now = new Date();
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length,
  }), [contacts]);

  // Selection
  const allSelected = filtered.length > 0 && filtered.every(c => selectedIds.has(c.id));
  function toggleAll() {
    if (allSelected) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map(c => c.id)));
  }
  function toggleOne(id: number) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  async function saveSmartList(name: string, rules: FilterRule[]) {
    try {
      const created = await apiFetch<SmartList>(`/accounts/${accountId}/smart-lists`, {
        method: "POST",
        body: JSON.stringify({ name, filters: rules }),
      });
      setSmartLists(prev => [...prev, created]);
      setActiveSmartList(created.id);
      toast({ title: `Smart list "${name}" saved` });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  }

  async function deleteSmartList(id: number) {
    await apiFetch(`/accounts/${accountId}/smart-lists/${id}`, { method: "DELETE" });
    setSmartLists(prev => prev.filter(l => l.id !== id));
    if (activeSmartList === id) setActiveSmartList("all");
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400 text-sm">
        <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> Loading contacts...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full -m-6">
      {/* ── Header ── */}
      <div className="px-6 pt-6 pb-4 bg-white border-b border-gray-100 shrink-0">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Users className="w-6 h-6 text-gray-400" /> Contacts
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">Manage leads, clients, and their activity in one place.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => toast({ title: "Export", description: "CSV export coming soon" })}>
              <Download className="w-3.5 h-3.5" /> Export
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => toast({ title: "Import", description: "CSV import coming soon" })}>
              <Upload className="w-3.5 h-3.5" /> Import
            </Button>
            <Button size="sm" className="gap-1.5 text-xs" onClick={() => setShowCreate(true)}>
              <Plus className="w-3.5 h-3.5" /> Add Contact
            </Button>
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-4 gap-3 mb-4">
          {[
            { label: "Total Contacts", value: stats.total, color: "text-gray-800" },
            { label: "Hot Leads", value: stats.hot, color: "text-red-600" },
            { label: "Warm Leads", value: stats.warm, color: "text-amber-600" },
            { label: "Added This Month", value: stats.thisMonth, color: "text-green-600" },
          ].map(s => (
            <div key={s.label} className="bg-gray-50 rounded-lg px-4 py-3 border border-gray-100">
              <div className={cn("text-2xl font-bold", s.color)}>{s.value}</div>
              <div className="text-xs text-gray-400 mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Smart list tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          <button
            onClick={() => { setActiveSmartList("all"); setFilters([]); }}
            className={cn(
              "flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors",
              activeSmartList === "all"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            )}
          >
            All Contacts <span className="ml-1 opacity-70">{contacts.length}</span>
          </button>
          {smartLists.map(sl => (
            <div key={sl.id} className="flex-shrink-0 flex items-center gap-0.5">
              <button
                onClick={() => setActiveSmartList(sl.id)}
                className={cn(
                  "px-3 py-1.5 rounded-l-full text-xs font-semibold transition-colors",
                  activeSmartList === sl.id
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                )}
              >
                {sl.name}
              </button>
              <button
                onClick={() => deleteSmartList(sl.id)}
                className={cn(
                  "px-1.5 py-1.5 rounded-r-full text-xs transition-colors",
                  activeSmartList === sl.id
                    ? "bg-blue-700 text-white hover:bg-red-600"
                    : "bg-gray-100 text-gray-400 hover:bg-red-100 hover:text-red-600"
                )}
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* ── Toolbar ── */}
      <div className="px-6 py-2.5 bg-white border-b border-gray-100 flex items-center gap-2 shrink-0">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input
            className="pl-8 h-8 text-sm"
            placeholder="Search name, email, phone..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Quick filters */}
        <Select value={scoreFilter} onValueChange={setScoreFilter}>
          <SelectTrigger className="h-8 w-32 text-xs"><SelectValue placeholder="Score" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Scores</SelectItem>
            <SelectItem value="hot">Hot</SelectItem>
            <SelectItem value="warm">Warm</SelectItem>
            <SelectItem value="cool">Cool</SelectItem>
          </SelectContent>
        </Select>

        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger className="h-8 w-32 text-xs"><SelectValue placeholder="Source" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            {SOURCES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>

        <Button
          variant={showFilters ? "default" : "outline"}
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={() => setShowFilters(s => !s)}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Filters
          {activeFilters.length > 0 && (
            <span className="ml-0.5 bg-white text-blue-600 rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold">
              {activeFilters.length}
            </span>
          )}
        </Button>

        <div className="ml-auto text-xs text-gray-400">
          {filtered.length} of {contacts.length} contacts
        </div>
      </div>

      {/* ── Main content area ── */}
      <div className="flex flex-1 overflow-hidden">
        {/* ── Table ── */}
        <div className="flex-1 overflow-auto">
          {/* Bulk action bar */}
          {selectedIds.size > 0 && (
            <div className="px-4 py-2 bg-white border-b border-gray-100 sticky top-0 z-10">
              <BulkActionBar
                count={selectedIds.size}
                accountId={accountId}
                selectedIds={[...selectedIds]}
                onDone={() => { setSelectedIds(new Set()); loadContacts(); }}
                onClear={() => setSelectedIds(new Set())}
              />
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-gray-400 gap-3">
              <Users className="w-10 h-10 opacity-30" />
              <div className="text-sm font-medium">No contacts found</div>
              <div className="text-xs">
                {contacts.length === 0
                  ? "Add your first contact to get started."
                  : "Try adjusting your search or filters."}
              </div>
              {contacts.length === 0 && (
                <Button size="sm" className="mt-2 gap-1.5" onClick={() => setShowCreate(true)}>
                  <Plus className="w-3.5 h-3.5" /> Add Contact
                </Button>
              )}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="w-10 px-4 py-2.5">
                    <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
                  </th>
                  <th className="text-left px-3 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Name</th>
                  <th className="text-left px-3 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Contact</th>
                  <th className="text-left px-3 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Score</th>
                  <th className="text-left px-3 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Tags</th>
                  <th className="text-left px-3 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Source</th>
                  <th className="text-left px-3 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Created</th>
                  <th className="text-left px-3 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Last Activity</th>
                  <th className="w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map(c => (
                  <tr
                    key={c.id}
                    className="hover:bg-gray-50 transition-colors cursor-pointer group"
                    onClick={() => setLocation(`/accounts/${accountId}/contacts/${c.id}`)}
                  >
                    <td className="px-4 py-3" onClick={e => { e.stopPropagation(); toggleOne(c.id); }}>
                      <Checkbox checked={selectedIds.has(c.id)} onCheckedChange={() => toggleOne(c.id)} />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <ContactAvatar name={c.name} size="sm" />
                        <div className="min-w-0">
                          <div className="font-semibold text-gray-900 truncate max-w-[140px]">{c.name}</div>
                          {c.businessName && (
                            <div className="text-xs text-gray-400 flex items-center gap-1 truncate max-w-[140px]">
                              <Building2 className="w-3 h-3 shrink-0" /> {c.businessName}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="space-y-0.5">
                        {c.email && (
                          <div className="flex items-center gap-1.5 text-xs text-gray-500 truncate max-w-[160px]">
                            <Mail className="w-3 h-3 shrink-0 text-gray-300" /> {c.email}
                          </div>
                        )}
                        {c.phone && (
                          <div className="flex items-center gap-1.5 text-xs text-gray-500">
                            <Phone className="w-3 h-3 shrink-0 text-gray-300" /> {c.phone}
                          </div>
                        )}
                        {c.city && (
                          <div className="flex items-center gap-1.5 text-xs text-gray-400">
                            <MapPin className="w-3 h-3 shrink-0 text-gray-300" /> {[c.city, c.state].filter(Boolean).join(", ")}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <ScoreBadge score={c.score} />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1 max-w-[140px]">
                        {c.tags.slice(0, 3).map(tag => (
                          <span key={tag} className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-gray-100 text-gray-600 truncate max-w-[80px]">{tag}</span>
                        ))}
                        {c.tags.length > 3 && (
                          <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-gray-100 text-gray-400">+{c.tags.length - 3}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      {c.source ? (
                        <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">{c.source}</span>
                      ) : (
                        <span className="text-xs text-gray-300">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs text-gray-400 whitespace-nowrap">
                      {format(new Date(c.createdAt), "MMM d, yyyy")}
                    </td>
                    <td className="px-3 py-3 text-xs text-gray-400 whitespace-nowrap">
                      {formatDistanceToNow(new Date(c.lastContact), { addSuffix: true })}
                    </td>
                    <td className="px-3 py-3" onClick={e => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button className="p-1 rounded hover:bg-gray-200 text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity">
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setLocation(`/accounts/${accountId}/contacts/${c.id}`)}>
                            <ExternalLink className="w-4 h-4 mr-2" /> View Details
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-red-600"
                            onClick={async () => {
                              if (!confirm("Delete this contact?")) return;
                              await apiFetch(`/accounts/${accountId}/contacts/${c.id}`, { method: "DELETE" });
                              setContacts(prev => prev.filter(x => x.id !== c.id));
                              toast({ title: "Contact deleted" });
                            }}
                          >
                            <Trash2 className="w-4 h-4 mr-2" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* ── Advanced Filters Panel ── */}
        {showFilters && (
          <AdvancedFiltersPanel
            filters={activeSmartList === "all" ? filters : (smartLists.find(l => l.id === activeSmartList)?.filters ?? [])}
            onChange={f => { setFilters(f); setActiveSmartList("all"); }}
            onClose={() => setShowFilters(false)}
            onSaveSmartList={saveSmartList}
          />
        )}
      </div>

      {/* ── Create Contact Dialog ── */}
      {showCreate && (
        <CreateContactDialog
          accountId={accountId}
          onCreated={c => { setContacts(prev => [c, ...prev]); setShowCreate(false); }}
          onClose={() => setShowCreate(false)}
        />
      )}

    </div>
  );
}
