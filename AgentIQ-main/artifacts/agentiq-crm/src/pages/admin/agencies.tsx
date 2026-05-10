import { useState, useEffect, useCallback } from "react";
import { Plus, Building2, Loader2, Pencil, Trash2, ArrowRight, Search, CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { apiFetch } from "@/lib/api";
import { format } from "date-fns";
import { useAuth } from "@/lib/auth/AuthProvider";
import { cn } from "@/lib/utils";

interface Agency {
  id: number; name: string; slug: string;
  ownerName: string; ownerEmail: string;
  plan: string; status: string;
  businessName: string | null; customDomain: string | null; createdAt: string;
}

const PLAN_STYLE: Record<string, string> = {
  starter:    "bg-gray-100 text-gray-600",
  pro:        "bg-blue-100 text-blue-700",
  enterprise: "bg-violet-100 text-violet-700",
};

const STATUS_META: Record<string, { style: string; icon: React.ElementType; dot: string }> = {
  active:    { style: "text-green-700 bg-green-50 border-green-200", icon: CheckCircle2, dot: "bg-green-500" },
  suspended: { style: "text-red-700 bg-red-50 border-red-200",       icon: AlertCircle,  dot: "bg-red-400"   },
  trial:     { style: "text-amber-700 bg-amber-50 border-amber-200", icon: Clock,         dot: "bg-amber-400" },
};

const BLANK = { name: "", slug: "", ownerName: "", ownerEmail: "", plan: "starter", status: "active" };

function planInitials(name: string) {
  return name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
}

export function AdminAgencies() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const { isSuperAdmin } = useAuth();
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Agency | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try { setAgencies(await apiFetch<Agency[]>("/admin/agencies")); } catch { setAgencies([]); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  function openCreate() { setForm(BLANK); setEditing(null); setShowForm(true); }
  function openEdit(a: Agency) {
    setForm({ name: a.name, slug: a.slug, ownerName: a.ownerName, ownerEmail: a.ownerEmail, plan: a.plan, status: a.status });
    setEditing(a); setShowForm(true);
  }
  function setF(k: string, v: string) { setForm(f => ({ ...f, [k]: v })); }

  async function handleSave() {
    if (!form.name.trim() || !form.slug.trim() || !form.ownerName.trim() || !form.ownerEmail.trim()) {
      toast({ title: "Required fields missing", variant: "destructive" }); return;
    }
    setSaving(true);
    try {
      if (editing) {
        const updated = await apiFetch<Agency>(`/admin/agencies/${editing.id}`, { method: "PATCH", body: JSON.stringify(form) });
        setAgencies(prev => prev.map(a => a.id === editing.id ? updated : a));
        toast({ title: "Agency updated" });
      } else {
        const created = await apiFetch<Agency>("/admin/agencies", { method: "POST", body: JSON.stringify(form) });
        setAgencies(prev => [...prev, created]);
        toast({ title: "Agency created" });
      }
      setShowForm(false);
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally { setSaving(false); }
  }

  async function handleDelete(a: Agency) {
    if (!confirm(`Delete agency "${a.name}"? This cannot be undone.`)) return;
    try {
      await apiFetch(`/admin/agencies/${a.id}`, { method: "DELETE" });
      setAgencies(prev => prev.filter(x => x.id !== a.id));
      toast({ title: "Agency deleted" });
    } catch (e: any) { toast({ title: "Error", description: e.message, variant: "destructive" }); }
  }

  const filtered = agencies.filter(a =>
    !search ||
    a.name.toLowerCase().includes(search.toLowerCase()) ||
    a.ownerName.toLowerCase().includes(search.toLowerCase()) ||
    a.ownerEmail.toLowerCase().includes(search.toLowerCase()) ||
    a.slug.toLowerCase().includes(search.toLowerCase())
  );

  const active = agencies.filter(a => a.status === "active").length;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">Agencies</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            {loading ? "Loading…" : `${agencies.length} total · ${active} active`}
          </p>
        </div>
        {isSuperAdmin && (
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors shadow-sm"
          >
            <Plus className="h-3.5 w-3.5" /> New Agency
          </button>
        )}
      </div>

      {/* Search */}
      {agencies.length > 0 && (
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input
              placeholder="Search by name, owner, or slug…"
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-gray-200 bg-white text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <span className="text-xs text-gray-400 shrink-0">
            {filtered.length} of {agencies.length}
          </span>
        </div>
      )}

      {/* List */}
      <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
        {loading ? (
          <div className="divide-y divide-gray-50">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-5 py-4 animate-pulse">
                <div className="w-10 h-10 rounded-xl bg-gray-100 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 bg-gray-100 rounded w-1/3" />
                  <div className="h-2.5 bg-gray-100 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : agencies.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center">
              <Building2 className="h-6 w-6 text-indigo-400" />
            </div>
            <p className="text-sm text-gray-500">No agencies yet.</p>
            {isSuperAdmin && (
              <button
                onClick={openCreate}
                className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-medium hover:bg-indigo-100 transition-colors"
              >
                Create first agency
              </button>
            )}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center py-12 gap-2">
            <p className="text-sm text-gray-400">No agencies match "<strong>{search}</strong>"</p>
            <button onClick={() => setSearch("")} className="text-xs text-indigo-600 hover:underline">Clear search</button>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {filtered.map(a => {
              const sm = STATUS_META[a.status] ?? STATUS_META.active;
              const pc = PLAN_STYLE[a.plan] ?? PLAN_STYLE.starter;
              return (
                <div key={a.id} className="flex items-center group hover:bg-gray-50 transition-colors">
                  {/* Main click area → agency dashboard */}
                  <button
                    className="flex-1 flex items-center gap-4 px-5 py-3.5 text-left"
                    onClick={() => navigate(`/products/crm/agency/${a.id}/dashboard`)}
                  >
                    {/* Avatar */}
                    <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center shrink-0 font-bold text-indigo-700 text-sm select-none">
                      {planInitials(a.name)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-gray-900 group-hover:text-indigo-700 transition-colors truncate">{a.name}</span>
                        <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-semibold capitalize", pc)}>{a.plan}</span>
                        <div className={cn("flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border font-medium capitalize", sm.style)}>
                          <div className={cn("w-1.5 h-1.5 rounded-full", sm.dot)} />
                          {a.status}
                        </div>
                      </div>
                      <div className="text-xs text-gray-400 mt-0.5 truncate">
                        {a.ownerName} · {a.ownerEmail} · /{a.slug}
                      </div>
                      <div className="text-[10px] text-gray-300 mt-0.5">
                        Created {format(new Date(a.createdAt), "MMM d, yyyy")}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all shrink-0 mr-1" />
                  </button>

                  {/* Edit / Delete buttons */}
                  {isSuperAdmin && (
                    <div className="flex items-center gap-1 pr-4 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        title="Edit agency"
                        onClick={e => { e.stopPropagation(); openEdit(a); }}
                        className="w-7 h-7 flex items-center justify-center rounded-md text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        title="Delete agency"
                        onClick={e => { e.stopPropagation(); handleDelete(a); }}
                        className="w-7 h-7 flex items-center justify-center rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit dialog */}
      {isSuperAdmin && (
        <Sheet open={showForm} onOpenChange={setShowForm}>
          <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
            <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
              <SheetTitle>{editing ? "Edit Agency" : "New Agency"}</SheetTitle>
            </SheetHeader>
            <div className="space-y-3 py-2">
              {[
                { k: "name",       label: "Agency Name",  ph: "Apex Marketing"          },
                { k: "slug",       label: "Slug",         ph: "apex-marketing"           },
                { k: "ownerName",  label: "Owner Name",   ph: "John Smith"               },
                { k: "ownerEmail", label: "Owner Email",  ph: "john@apexmarketing.com"   },
              ].map(({ k, label, ph }) => (
                <div key={k} className="space-y-1">
                  <Label className="text-xs font-medium">{label}</Label>
                  <Input
                    className="h-8 text-sm"
                    placeholder={ph}
                    value={(form as any)[k]}
                    onChange={e => setF(k, e.target.value)}
                  />
                </div>
              ))}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Plan</Label>
                  <Select value={form.plan} onValueChange={v => setF("plan", v)}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="starter">Starter</SelectItem>
                      <SelectItem value="pro">Pro</SelectItem>
                      <SelectItem value="enterprise">Enterprise</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Status</Label>
                  <Select value={form.status} onValueChange={v => setF("status", v)}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="trial">Trial</SelectItem>
                      <SelectItem value="suspended">Suspended</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
              <Button variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={saving}
                className="bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                {saving && <Loader2 className="h-3 w-3 animate-spin mr-1.5" />}
                {editing ? "Save Changes" : "Create Agency"}
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
