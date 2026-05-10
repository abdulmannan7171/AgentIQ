import { useState, useEffect, useCallback } from "react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Plus, ListFilter, Users, Trash2, Edit3, Loader2,
  RefreshCw, X, Eye, ChevronRight,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface FilterRule {
  id: string;
  field: string;
  operator: string;
  value: string;
}

interface SmartList {
  id: number; accountId: number; name: string;
  filters: FilterRule[]; contactCount?: number;
  createdAt: string; updatedAt: string;
}

interface Contact {
  id: number; name: string; email?: string; phone?: string;
  score?: string; tags?: string[];
}

// ─── Constants ────────────────────────────────────────────────────────────────

const FIELD_OPTIONS = [
  { value: "name",        label: "Name" },
  { value: "email",       label: "Email" },
  { value: "phone",       label: "Phone" },
  { value: "businessName",label: "Business Name" },
  { value: "score",       label: "Lead Score" },
  { value: "source",      label: "Source" },
  { value: "city",        label: "City" },
  { value: "tags",        label: "Tags" },
  { value: "createdAt",   label: "Created Date" },
];

const OPERATOR_OPTIONS: Record<string, { value: string; label: string }[]> = {
  default: [
    { value: "equals",       label: "equals" },
    { value: "not_equals",   label: "does not equal" },
    { value: "contains",     label: "contains" },
    { value: "not_contains", label: "does not contain" },
    { value: "is_empty",     label: "is empty" },
    { value: "not_empty",    label: "is not empty" },
  ],
  tags: [
    { value: "has_tag",     label: "has tag" },
    { value: "not_has_tag", label: "does not have tag" },
    { value: "is_empty",    label: "has no tags" },
    { value: "not_empty",   label: "has any tag" },
  ],
  createdAt: [
    { value: "greater_than", label: "is after" },
    { value: "less_than",    label: "is before" },
    { value: "equals",       label: "is on" },
  ],
};

const noValueOperators = ["is_empty", "not_empty", "has_no_tags"];

// ─── Filter Builder ───────────────────────────────────────────────────────────

function FilterRow({ rule, onChange, onRemove }: {
  rule: FilterRule;
  onChange: (updated: FilterRule) => void;
  onRemove: () => void;
}) {
  const operators = OPERATOR_OPTIONS[rule.field] ?? OPERATOR_OPTIONS.default;
  const needsValue = !noValueOperators.includes(rule.operator);

  return (
    <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-xl border border-gray-200">
      <Select value={rule.field} onValueChange={v => onChange({ ...rule, field: v, operator: (OPERATOR_OPTIONS[v] ?? OPERATOR_OPTIONS.default)[0].value, value: "" })}>
        <SelectTrigger className="h-8 text-xs w-36 shrink-0"><SelectValue /></SelectTrigger>
        <SelectContent>{FIELD_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
      </Select>
      <Select value={rule.operator} onValueChange={v => onChange({ ...rule, operator: v })}>
        <SelectTrigger className="h-8 text-xs w-40 shrink-0"><SelectValue /></SelectTrigger>
        <SelectContent>{operators.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
      </Select>
      {needsValue && (
        <Input className="h-8 text-xs flex-1 min-w-0" value={rule.value} onChange={e => onChange({ ...rule, value: e.target.value })} placeholder="Value..." />
      )}
      <button onClick={onRemove} className="text-gray-300 hover:text-red-500 transition-colors shrink-0">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

// ─── List Modal ───────────────────────────────────────────────────────────────

function ListModal({ list, accountId, onClose, onSave }: {
  list: SmartList | null;
  accountId: number;
  onClose: () => void;
  onSave: (data: { name: string; filters: Omit<FilterRule, "id">[] }) => void;
}) {
  const { toast } = useToast();
  const [name, setName]       = useState(list?.name ?? "");
  const [rules, setRules]     = useState<FilterRule[]>(
    (list?.filters ?? []).map((r, i) => ({ ...r, id: String(i) }))
  );
  const [preview, setPreview] = useState<{ contactCount: number; contacts: Contact[] } | null>(null);
  const [previewing, setPreviewing] = useState(false);

  const addRule = () => setRules(prev => [...prev, {
    id: Date.now().toString(), field: "name", operator: "contains", value: "",
  }]);

  const runPreview = async () => {
    setPreviewing(true);
    try {
      const result = await apiFetch<{ contactCount: number; contacts: Contact[] }>(
        `/accounts/${accountId}/smart-lists/preview`,
        { method: "POST", body: JSON.stringify({ filters: rules.map(({ id, ...r }) => r) }) }
      );
      setPreview(result);
    } catch { toast({ title: "Preview failed", variant: "destructive" }); }
    finally { setPreviewing(false); }
  };

  const handleSave = () => {
    if (!name.trim()) { toast({ title: "List name required", variant: "destructive" }); return; }
    onSave({ name, filters: rules.map(({ id, ...r }) => r) });
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent className="w-[540px] sm:max-w-[540px] flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <SheetTitle>{list ? "Edit Smart List" : "New Smart List"}</SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div>
            <Label>List Name *</Label>
            <Input className="mt-1" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Hot Leads in Dallas" />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Filter Rules</Label>
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={addRule}>
                <Plus className="w-3 h-3 mr-1" />Add Rule
              </Button>
            </div>
            <div className="space-y-2">
              {rules.length === 0 && (
                <div className="py-6 text-center text-sm text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
                  No filters — list will include all contacts
                </div>
              )}
              {rules.map(rule => (
                <FilterRow key={rule.id} rule={rule}
                  onChange={updated => setRules(prev => prev.map(r => r.id === rule.id ? updated : r))}
                  onRemove={() => setRules(prev => prev.filter(r => r.id !== rule.id))}
                />
              ))}
            </div>
            {rules.length > 1 && (
              <p className="text-xs text-gray-400 mt-1.5">All rules must match (AND logic)</p>
            )}
          </div>

          {/* Preview */}
          <div className="border-t border-gray-100 pt-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Preview</p>
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={runPreview} disabled={previewing}>
                {previewing ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Eye className="w-3 h-3 mr-1" />}
                {previewing ? "Loading…" : "Run Preview"}
              </Button>
            </div>
            {preview && (
              <div className="bg-gray-50 rounded-xl p-3 space-y-2">
                <p className="text-sm font-semibold text-gray-700">
                  {preview.contactCount} matching contact{preview.contactCount !== 1 ? "s" : ""}
                </p>
                {preview.contacts.slice(0, 5).map(c => (
                  <div key={c.id} className="flex items-center gap-2 text-sm">
                    <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                      {c.name.slice(0, 1).toUpperCase()}
                    </div>
                    <span className="text-gray-700">{c.name}</span>
                    {c.email && <span className="text-gray-400 text-xs">{c.email}</span>}
                  </div>
                ))}
                {preview.contactCount > 5 && <p className="text-xs text-gray-400">…and {preview.contactCount - 5} more</p>}
              </div>
            )}
          </div>
        </div>
        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave}>{list ? "Save Changes" : "Create List"}</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── Contacts Panel ───────────────────────────────────────────────────────────

function ContactsPanel({ listId, accountId, onClose }: { listId: number; accountId: number; onClose: () => void }) {
  const { toast } = useToast();
  const [data, setData]       = useState<{ contactCount: number; contacts: Contact[] } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ contactCount: number; contacts: Contact[] }>(`/accounts/${accountId}/smart-lists/${listId}`)
      .then(setData).catch(() => toast({ title: "Failed to load contacts", variant: "destructive" }))
      .finally(() => setLoading(false));
  }, [listId, accountId]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div className="w-full max-w-sm bg-white border-l border-gray-200 h-full flex flex-col shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="font-semibold text-gray-900">Matching Contacts</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"><X className="w-4 h-4 text-gray-400" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-500 mb-3">{data?.contactCount ?? 0} contacts</p>
              {(data?.contacts ?? []).map(c => (
                <div key={c.id} className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:bg-gray-50">
                  <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center shrink-0">
                    {c.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{c.name}</p>
                    {c.email && <p className="text-xs text-gray-400 truncate">{c.email}</p>}
                  </div>
                  {c.score && (
                    <Badge variant="outline" className="text-[10px] capitalize shrink-0">{c.score}</Badge>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function AccountSmartLists({ accountId }: { accountId: number }) {
  const { toast }             = useToast();
  const [lists, setLists]     = useState<SmartList[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal]     = useState<SmartList | null | "new">(null);
  const [viewList, setViewList] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setLists(await apiFetch<SmartList[]>(`/accounts/${accountId}/smart-lists`)); }
    catch { toast({ title: "Failed to load lists", variant: "destructive" }); }
    finally { setLoading(false); }
  }, [accountId]);

  useEffect(() => { load(); }, [load]);

  const saveList = async (data: { name: string; filters: Omit<FilterRule, "id">[] }) => {
    try {
      if (modal && modal !== "new") {
        const updated = await apiFetch<SmartList>(`/accounts/${accountId}/smart-lists/${(modal as SmartList).id}`, { method: "PATCH", body: JSON.stringify(data) });
        setLists(l => l.map(x => x.id === updated.id ? updated : x));
        toast({ title: "List updated" });
      } else {
        const created = await apiFetch<SmartList>(`/accounts/${accountId}/smart-lists`, { method: "POST", body: JSON.stringify(data) });
        setLists(l => [created, ...l]);
        toast({ title: "List created" });
      }
      setModal(null);
    } catch { toast({ title: "Failed to save", variant: "destructive" }); }
  };

  const deleteList = async (id: number) => {
    try {
      await apiFetch(`/accounts/${accountId}/smart-lists/${id}`, { method: "DELETE" });
      setLists(l => l.filter(x => x.id !== id));
      toast({ title: "List deleted" });
    } catch { toast({ title: "Failed to delete", variant: "destructive" }); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <ListFilter className="w-5 h-5 text-indigo-600" />Smart Lists
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">Dynamic contact segments that update automatically based on filters</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className={cn("w-4 h-4 mr-1.5", loading && "animate-spin")} />Refresh
          </Button>
          <Button size="sm" onClick={() => setModal("new")}><Plus className="w-4 h-4 mr-1.5" />New List</Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>
      ) : lists.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 gap-3 text-center border-2 border-dashed border-gray-200 rounded-2xl">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center"><ListFilter className="w-7 h-7 text-indigo-400" /></div>
          <div>
            <p className="font-semibold text-gray-700">No smart lists yet</p>
            <p className="text-sm text-gray-500 mt-0.5">Create filter-based lists to segment your contacts dynamically</p>
          </div>
          <Button size="sm" onClick={() => setModal("new")}><Plus className="w-4 h-4 mr-1.5" />Create Smart List</Button>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {lists.map(list => {
            const filters = Array.isArray(list.filters) ? list.filters as FilterRule[] : [];
            return (
              <div key={list.id} className="bg-white border border-gray-200 rounded-2xl p-5 hover:shadow-sm transition-all group">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
                      <ListFilter className="w-4 h-4 text-indigo-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{list.name}</p>
                      <p className="text-[10px] text-gray-400 mt-0.5">{filters.length} filter rule{filters.length !== 1 ? "s" : ""}</p>
                    </div>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setModal(list)}>
                      <Edit3 className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500 hover:text-red-700" onClick={() => deleteList(list.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Filter chips */}
                {filters.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-3">
                    {filters.slice(0, 3).map((f, i) => (
                      <Badge key={i} variant="outline" className="text-[10px] text-gray-500 font-mono">
                        {f.field} {f.operator.replace(/_/g, " ")} {f.value && `"${f.value.slice(0, 15)}${f.value.length > 15 ? "…" : ""}"`}
                      </Badge>
                    ))}
                    {filters.length > 3 && <Badge variant="outline" className="text-[10px] text-gray-400">+{filters.length - 3} more</Badge>}
                  </div>
                )}

                <button
                  onClick={() => setViewList(list.id)}
                  className="flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-800 font-medium transition-colors"
                >
                  <Users className="w-3.5 h-3.5" />
                  {list.contactCount != null ? `${list.contactCount} contacts` : "View contacts"}
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {modal !== null && (
        <ListModal
          list={modal === "new" ? null : modal as SmartList}
          accountId={accountId}
          onClose={() => setModal(null)}
          onSave={saveList}
        />
      )}

      {viewList !== null && (
        <ContactsPanel listId={viewList} accountId={accountId} onClose={() => setViewList(null)} />
      )}
    </div>
  );
}
