import { useState, useEffect, useCallback } from "react";
import { Plus, Building2, Loader2, Pencil, Trash2, ExternalLink, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { apiFetch } from "@/lib/api";
import { format } from "date-fns";
import { useAuth } from "@/lib/auth/AuthProvider";

interface Agency {
  id: number;
  name: string;
  slug: string;
  ownerName: string;
  ownerEmail: string;
  plan: string;
  status: string;
  businessName: string | null;
  customDomain: string | null;
  createdAt: string;
}

const PLAN_COLORS: Record<string, string> = {
  starter: "bg-gray-100 text-gray-700 border-gray-200",
  pro: "bg-blue-100 text-blue-700 border-blue-200",
  enterprise: "bg-purple-100 text-purple-700 border-purple-200",
};

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-100 text-green-700 border-green-200",
  suspended: "bg-red-100 text-red-700 border-red-200",
  trial: "bg-amber-100 text-amber-700 border-amber-200",
};

const BLANK = { name: "", slug: "", ownerName: "", ownerEmail: "", plan: "starter", status: "active" };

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

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Agencies</h1>
          <p className="text-gray-500 text-sm mt-1">Manage all agencies on the platform.</p>
        </div>
        {isSuperAdmin && (
          <Button onClick={openCreate} className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm gap-1.5">
            <Plus className="h-4 w-4" /> New Agency
          </Button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => navigate("/products/crm")} className="gap-1.5">
          <ExternalLink className="h-3.5 w-3.5" /> Open CRM
        </Button>
        <Button variant="outline" size="sm" onClick={() => navigate("/admin/manage-products")} className="gap-1.5">
          <Building2 className="h-3.5 w-3.5" /> Products
        </Button>
      </div>

      {agencies.length > 0 && (
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <Input
              placeholder="Search agencies..."
              className="pl-9 h-9 text-sm"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <span className="text-xs text-gray-400">{filtered.length} of {agencies.length} agenc{agencies.length === 1 ? "y" : "ies"}</span>
        </div>
      )}

      <div className="grid gap-3">
        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
        ) : agencies.length === 0 ? (
          <Card className="border-2 border-dashed border-gray-200 shadow-none">
            <CardContent className="flex flex-col items-center py-16 gap-3">
              <Building2 className="h-10 w-10 text-gray-300" />
              <p className="text-sm text-gray-500">No agencies yet.{isSuperAdmin ? " Create the first one." : ""}</p>
              {isSuperAdmin && (
                <Button onClick={openCreate} size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5">
                  <Plus className="h-3.5 w-3.5" /> Create Agency
                </Button>
              )}
            </CardContent>
          </Card>
        ) : filtered.length === 0 ? (
          <Card className="border-dashed border-gray-200 shadow-none">
            <CardContent className="flex flex-col items-center py-10 gap-2">
              <p className="text-sm text-gray-500">No agencies match "{search}"</p>
              <Button variant="ghost" size="sm" onClick={() => setSearch("")}>Clear search</Button>
            </CardContent>
          </Card>
        ) : filtered.map(a => (
          <Card key={a.id} className="border-gray-200 shadow-sm hover:shadow-md transition-all group">
            <CardContent className="p-0">
              <div className="flex items-stretch">
                <button
                  className="flex-1 flex items-center gap-4 p-4 text-left hover:bg-indigo-50/40 transition-colors rounded-l-lg"
                  onClick={() => navigate(`/products/crm/agency/${a.id}/dashboard`)}
                >
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5 text-indigo-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-gray-900 text-sm group-hover:text-indigo-700 transition-colors">{a.name}</span>
                      <Badge className={`text-xs px-1.5 py-0 border capitalize ${PLAN_COLORS[a.plan] ?? PLAN_COLORS.starter}`}>{a.plan}</Badge>
                      <Badge className={`text-xs px-1.5 py-0 border capitalize ${STATUS_COLORS[a.status] ?? STATUS_COLORS.active}`}>{a.status}</Badge>
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">{a.ownerName} · {a.ownerEmail}</div>
                    <div className="text-xs text-gray-400 mt-0.5">/{a.slug} · Created {format(new Date(a.createdAt), "MMM d, yyyy")}</div>
                  </div>
                  <div className="shrink-0 flex items-center gap-1.5 text-xs text-indigo-500 font-medium opacity-0 group-hover:opacity-100 transition-opacity pr-2">
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Agency
                  </div>
                </button>

                {isSuperAdmin && (
                  <div className="flex items-center gap-1 pr-3 border-l border-gray-100 pl-3">
                    <Button
                      size="icon" variant="ghost"
                      className="h-7 w-7 text-gray-400 hover:text-indigo-600"
                      title="Edit agency"
                      onClick={e => { e.stopPropagation(); openEdit(a); }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon" variant="ghost"
                      className="h-7 w-7 text-gray-400 hover:text-red-600"
                      title="Delete agency"
                      onClick={e => { e.stopPropagation(); handleDelete(a); }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {isSuperAdmin && <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Agency" : "Create Agency"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {[
              { k: "name", label: "Agency Name", ph: "Apex Marketing" },
              { k: "slug", label: "Slug", ph: "apex-marketing" },
              { k: "ownerName", label: "Owner Name", ph: "John Smith" },
              { k: "ownerEmail", label: "Owner Email", ph: "john@apexmarketing.com" },
            ].map(({ k, label, ph }) => (
              <div key={k} className="space-y-1">
                <Label className="text-xs">{label}</Label>
                <Input className="h-8 text-sm" placeholder={ph} value={(form as any)[k]} onChange={e => setF(k, e.target.value)} />
              </div>
            ))}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Plan</Label>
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
                <Label className="text-xs">Status</Label>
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
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSave} disabled={saving} className="bg-indigo-600 hover:bg-indigo-700 text-white">
              {saving ? <Loader2 className="h-3 w-3 animate-spin mr-2" /> : null}
              {editing ? "Save Changes" : "Create Agency"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>}
    </div>
  );
}
