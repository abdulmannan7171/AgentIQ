import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Search, MoreHorizontal, Edit3, Copy, Trash2, ExternalLink,
  FileText, CheckCircle2, Clock, Users, ClipboardList, Code2, LayoutDashboard,
  Globe, BookOpen, ShoppingBag,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

interface FormRow {
  id: number; account_id: number; name: string; description: string;
  status: string; submissions: number; created_at: string; updated_at: string;
}

// ── Sub-nav tabs for Sites ────────────────────────────────────────────────────
const SITES_TABS = [
  { key: "forms", label: "Forms", icon: ClipboardList },
  { key: "websites", label: "Websites", icon: Globe, comingSoon: true },
  { key: "funnels", label: "Funnels", icon: LayoutDashboard, comingSoon: true },
  { key: "blogs", label: "Blog", icon: BookOpen, comingSoon: true },
  { key: "store", label: "Store", icon: ShoppingBag, comingSoon: true },
];

export function AccountForms({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [forms, setForms] = useState<FormRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [activeTab, setActiveTab] = useState("forms");

  useEffect(() => {
    apiFetch<FormRow[]>(`/accounts/${accountId}/forms`)
      .then(setForms)
      .catch(() => toast({ title: "Failed to load forms", variant: "destructive" }))
      .finally(() => setLoading(false));
  }, [accountId]);

  const filtered = forms.filter(f =>
    f.name.toLowerCase().includes(search.toLowerCase()) ||
    f.description.toLowerCase().includes(search.toLowerCase())
  );

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const form = await apiFetch<FormRow>(`/accounts/${accountId}/forms`, {
        method: "POST", body: JSON.stringify({ name: newName.trim() }),
      });
      setCreateOpen(false);
      setNewName("");
      setLocation(`/accounts/${accountId}/forms/${form.id}/edit`);
    } catch { toast({ title: "Failed to create form", variant: "destructive" }); }
    finally { setCreating(false); }
  };

  const handleDuplicate = async (form: FormRow) => {
    try {
      const dup = await apiFetch<FormRow>(`/accounts/${accountId}/forms/${form.id}/duplicate`, { method: "POST" });
      setForms(prev => [dup, ...prev]);
      toast({ title: "Form duplicated" });
    } catch { toast({ title: "Duplicate failed", variant: "destructive" }); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this form? This cannot be undone.")) return;
    try {
      await apiFetch(`/accounts/${accountId}/forms/${id}`, { method: "DELETE" });
      setForms(prev => prev.filter(f => f.id !== id));
      toast({ title: "Form deleted" });
    } catch { toast({ title: "Delete failed", variant: "destructive" }); }
  };

  const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  if (activeTab !== "forms") {
    return (
      <div className="-m-6">
        {/* Sites sub-nav */}
        <div className="bg-white border-b px-6">
          <div className="flex items-center gap-1">
            {SITES_TABS.map(t => (
              <button key={t.key} onClick={() => setActiveTab(t.key)}
                className={cn("flex items-center gap-1.5 px-4 py-3 text-sm font-medium border-b-2 transition-colors", activeTab === t.key ? "border-primary text-primary" : "border-transparent text-gray-500 hover:text-gray-700")}>
                <t.icon className="w-4 h-4" />
                {t.label}
                {t.comingSoon && <Badge variant="secondary" className="text-[9px] h-4 px-1">Soon</Badge>}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col items-center justify-center h-[60vh] gap-4 text-center">
          <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center">
            <Globe className="w-8 h-8 text-gray-300" />
          </div>
          <div>
            <p className="text-lg font-semibold text-gray-700">Coming Soon</p>
            <p className="text-sm text-gray-400 mt-1">This feature is under development</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setActiveTab("forms")}>Back to Forms</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="-m-6">
      {/* Sites sub-nav */}
      <div className="bg-white border-b px-6">
        <div className="flex items-center gap-1">
          {SITES_TABS.map(t => (
            <button key={t.key} onClick={() => setActiveTab(t.key)}
              className={cn("flex items-center gap-1.5 px-4 py-3 text-sm font-medium border-b-2 transition-colors", activeTab === t.key ? "border-primary text-primary" : "border-transparent text-gray-500 hover:text-gray-700")}>
              <t.icon className="w-4 h-4" />
              {t.label}
              {t.comingSoon && <Badge variant="secondary" className="text-[9px] h-4 px-1">Soon</Badge>}
            </button>
          ))}
        </div>
      </div>

      {/* Header */}
      <div className="px-6 py-5 flex items-center justify-between bg-white border-b">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Forms</h1>
          <p className="text-sm text-gray-500 mt-0.5">Create and manage lead capture forms for your business</p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="gap-2">
          <Plus className="w-4 h-4" /> Add Form
        </Button>
      </div>

      {/* Content */}
      <div className="p-6">
        {/* Search + count */}
        <div className="flex items-center gap-3 mb-5">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search forms..." className="pl-9 h-9" />
          </div>
          <span className="text-sm text-gray-400">{filtered.length} form{filtered.length !== 1 ? "s" : ""}</span>
        </div>

        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map(i => <div key={i} className="h-44 rounded-xl bg-gray-100 animate-pulse" />)}
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 text-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 border-2 border-dashed border-blue-200 flex items-center justify-center">
              <ClipboardList className="w-8 h-8 text-blue-300" />
            </div>
            <div>
              <p className="font-semibold text-gray-700">{search ? "No forms match your search" : "No forms yet"}</p>
              <p className="text-sm text-gray-400 mt-1">{search ? "Try a different keyword" : "Create your first form to start capturing leads"}</p>
            </div>
            {!search && (
              <Button onClick={() => setCreateOpen(true)} className="gap-2 mt-2">
                <Plus className="w-4 h-4" /> Create Your First Form
              </Button>
            )}
          </div>
        )}

        {!loading && filtered.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map(form => (
              <FormCard
                key={form.id}
                form={form}
                onEdit={() => setLocation(`/accounts/${accountId}/forms/${form.id}/edit`)}
                onDuplicate={() => handleDuplicate(form)}
                onDelete={() => handleDelete(form.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Create Dialog */}
      <Sheet open={createOpen} onOpenChange={v => { setCreateOpen(v); if (!v) setNewName(""); }}>
        <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle>Create New Form</SheetTitle>
          </SheetHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>Form Name</Label>
              <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="e.g. Contact Form, Lead Capture..." autoFocus
                onKeyDown={e => e.key === "Enter" && handleCreate()} />
            </div>
            <div className="flex gap-2 justify-end pt-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button onClick={handleCreate} disabled={creating || !newName.trim()}>
                {creating ? "Creating…" : "Create & Open Builder"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ── Form Card ─────────────────────────────────────────────────────────────────
function FormCard({ form, onEdit, onDuplicate, onDelete }: {
  form: FormRow; onEdit: () => void; onDuplicate: () => void; onDelete: () => void;
}) {
  const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  return (
    <div className="bg-white rounded-xl border border-gray-200 hover:border-gray-300 hover:shadow-md transition-all overflow-hidden group flex flex-col">
      {/* Preview area */}
      <div onClick={onEdit} className="cursor-pointer h-36 bg-gradient-to-br from-slate-50 to-slate-100 border-b flex items-center justify-center relative overflow-hidden">
        <div className="w-48 space-y-2 scale-75 pointer-events-none">
          <div className="h-2 bg-gray-300 rounded w-3/4" />
          <div className="h-7 bg-white rounded border border-gray-200" />
          <div className="h-2 bg-gray-300 rounded w-1/2" />
          <div className="h-7 bg-white rounded border border-gray-200" />
          <div className="h-2 bg-gray-300 rounded w-2/3" />
          <div className="h-8 bg-blue-600 rounded w-full" />
        </div>
        <div className="absolute inset-0 bg-white/0 group-hover:bg-white/10 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
          <span className="bg-white text-gray-700 text-xs font-semibold px-3 py-1.5 rounded-lg shadow border">Open Builder</span>
        </div>
      </div>

      {/* Info */}
      <div className="p-4 flex-1 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold text-sm text-gray-900 truncate">{form.name}</p>
            {form.description && <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{form.description}</p>}
          </div>
          <Badge variant={form.status === "active" ? "default" : "secondary"} className={cn("text-[10px] shrink-0", form.status === "active" ? "bg-green-50 text-green-700 border-green-200" : "")}>
            {form.status === "active" ? <CheckCircle2 className="w-2.5 h-2.5 mr-1" /> : <Clock className="w-2.5 h-2.5 mr-1" />}
            {form.status}
          </Badge>
        </div>

        <div className="flex items-center gap-4 text-xs text-gray-500">
          <span className="flex items-center gap-1"><Users className="w-3 h-3" />{form.submissions} submissions</span>
          <span className="flex items-center gap-1"><Clock className="w-3 h-3" />Updated {fmtDate(form.updated_at)}</span>
        </div>

        <div className="flex items-center gap-1.5 pt-1 border-t">
          <Button size="sm" className="flex-1 h-7 text-xs gap-1" onClick={onEdit}>
            <Edit3 className="w-3 h-3" /> Edit
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="ghost" className="h-7 w-7 p-0">
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem className="gap-2 text-xs" onClick={onEdit}><Edit3 className="w-3.5 h-3.5" /> Open Builder</DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-xs" onClick={onDuplicate}><Copy className="w-3.5 h-3.5" /> Duplicate</DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-xs" disabled><Code2 className="w-3.5 h-3.5" /> Get Embed Code</DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-xs" disabled><ExternalLink className="w-3.5 h-3.5" /> Preview</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 text-xs text-destructive focus:text-destructive" onClick={onDelete}><Trash2 className="w-3.5 h-3.5" /> Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}
