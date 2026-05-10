import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Trash2, Tag, Search, Pencil, ChevronRight, Check, ArrowUpDown,
  Users as UsersIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Types & constants ────────────────────────────────────────────────────────

interface ContactTag {
  id: number;
  name: string;
  color: string;   // hex
  count: number;
  createdAt: Date;
}

const PRESET_COLORS = [
  "#3B82F6", // blue
  "#8B5CF6", // violet
  "#10B981", // emerald
  "#F59E0B", // amber
  "#EF4444", // red
  "#EC4899", // pink
  "#06B6D4", // cyan
  "#F97316", // orange
  "#14B8A6", // teal
  "#6366F1", // indigo
  "#84CC16", // lime
  "#64748B", // slate
];

function hexToClasses(hex: string): { bg: string; text: string; border: string } {
  return { bg: `${hex}18`, text: hex, border: `${hex}40` };
}

function colorLabel(hex: string) {
  const c = PRESET_COLORS.indexOf(hex);
  return c >= 0 ? ["Blue","Violet","Emerald","Amber","Red","Pink","Cyan","Orange","Teal","Indigo","Lime","Slate"][c] : "Custom";
}

function formatDate(d: Date) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// ─── Seed ─────────────────────────────────────────────────────────────────────

const INITIAL_TAGS: ContactTag[] = [
  { id: 1,  name: "Hot Lead",            color: "#EF4444", count: 14, createdAt: new Date("2025-01-10") },
  { id: 2,  name: "VIP Customer",        color: "#8B5CF6", count: 8,  createdAt: new Date("2025-01-15") },
  { id: 3,  name: "Follow-up Required",  color: "#F59E0B", count: 22, createdAt: new Date("2025-02-01") },
  { id: 4,  name: "Contract Sent",       color: "#3B82F6", count: 5,  createdAt: new Date("2025-02-20") },
  { id: 5,  name: "New Lead",            color: "#10B981", count: 31, createdAt: new Date("2025-03-01") },
  { id: 6,  name: "Cold Lead",           color: "#64748B", count: 17, createdAt: new Date("2025-03-15") },
  { id: 7,  name: "Appointment Booked",  color: "#06B6D4", count: 9,  createdAt: new Date("2025-03-20") },
  { id: 8,  name: "Proposal Sent",       color: "#6366F1", count: 6,  createdAt: new Date("2025-04-01") },
  { id: 9,  name: "Closed Won",          color: "#14B8A6", count: 3,  createdAt: new Date("2025-04-05") },
  { id: 10, name: "Lost — Price",        color: "#EC4899", count: 7,  createdAt: new Date("2025-04-06") },
];

type SortField = "name" | "count" | "date";

// ─── Main Component ───────────────────────────────────────────────────────────

export function AccountTags({ accountId: _accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [tags, setTags] = useState<ContactTag[]>(INITIAL_TAGS);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortField>("date");
  const [sortAsc, setSortAsc] = useState(false);

  // inline add row
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(PRESET_COLORS[0]);
  const addInputRef = useRef<HTMLInputElement>(null);

  // edit dialog
  const [editTarget, setEditTarget] = useState<ContactTag | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState(PRESET_COLORS[0]);

  // delete dialog
  const [deleteTarget, setDeleteTarget] = useState<ContactTag | null>(null);

  // ── Derived ────────────────────────────────────────────────────────────────

  const filtered = tags
    .filter(t => t.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      let cmp = 0;
      if (sort === "name")  cmp = a.name.localeCompare(b.name);
      if (sort === "count") cmp = a.count - b.count;
      if (sort === "date")  cmp = a.createdAt.getTime() - b.createdAt.getTime();
      return sortAsc ? cmp : -cmp;
    });

  function toggleSort(field: SortField) {
    if (sort === field) setSortAsc(a => !a);
    else { setSort(field); setSortAsc(false); }
  }

  // ── Add ────────────────────────────────────────────────────────────────────

  function openAdd() {
    setAdding(true);
    setNewName(""); setNewColor(PRESET_COLORS[0]);
    setTimeout(() => addInputRef.current?.focus(), 50);
  }

  function handleAdd() {
    const name = newName.trim();
    if (!name) { toast({ title: "Tag name required", variant: "destructive" }); return; }
    if (tags.some(t => t.name.toLowerCase() === name.toLowerCase())) {
      toast({ title: "Duplicate tag", description: `"${name}" already exists.`, variant: "destructive" }); return;
    }
    setTags(ts => [...ts, { id: Date.now(), name, color: newColor, count: 0, createdAt: new Date() }]);
    toast({ title: "Tag created", description: `"${name}" has been added.` });
    setAdding(false); setNewName("");
  }

  // ── Edit ───────────────────────────────────────────────────────────────────

  function openEdit(tag: ContactTag) {
    setEditTarget(tag); setEditName(tag.name); setEditColor(tag.color);
  }

  function handleEdit() {
    if (!editTarget) return;
    const name = editName.trim();
    if (!name) { toast({ title: "Tag name required", variant: "destructive" }); return; }
    if (tags.some(t => t.id !== editTarget.id && t.name.toLowerCase() === name.toLowerCase())) {
      toast({ title: "Duplicate tag", description: `"${name}" already exists.`, variant: "destructive" }); return;
    }
    setTags(ts => ts.map(t => t.id === editTarget.id ? { ...t, name, color: editColor } : t));
    toast({ title: "Tag updated" });
    setEditTarget(null);
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  function handleDelete() {
    if (!deleteTarget) return;
    setTags(ts => ts.filter(t => t.id !== deleteTarget.id));
    toast({ title: "Tag deleted", description: `"${deleteTarget.name}" has been removed from all contacts.` });
    setDeleteTarget(null);
  }

  const totalContacts = tags.reduce((a, t) => a + t.count, 0);

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-1">
        <span>Settings</span>
        <ChevronRight className="w-3 h-3" />
        <span className="text-gray-700 font-medium">Tags</span>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Tags</h1>
          <p className="text-sm text-gray-500 mt-0.5">Organize and segment contacts using color-coded tags.</p>
        </div>
        <Button onClick={openAdd} className="gap-2 h-9">
          <Plus className="w-4 h-4" /> New Tag
        </Button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Total Tags", value: tags.length, icon: <Tag className="w-4 h-4" /> },
          { label: "Tagged Contacts", value: totalContacts, icon: <UsersIcon className="w-4 h-4" /> },
          { label: "Avg per Tag", value: tags.length ? Math.round(totalContacts / tags.length) : 0, icon: <Tag className="w-4 h-4" /> },
        ].map(s => (
          <div key={s.label} className="bg-white border border-gray-200 rounded-xl px-4 py-3 flex items-center gap-3 shadow-sm">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">{s.icon}</div>
            <div>
              <div className="text-xl font-bold text-gray-900">{s.value}</div>
              <div className="text-[11px] text-gray-500 font-medium">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <Input className="pl-9 h-9 text-sm" placeholder="Search tags..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {/* Inline add row */}
      {adding && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl px-5 py-3.5 flex items-center gap-3">
          <ColorSwatch color={newColor} size="lg" />
          <Input
            ref={addInputRef}
            placeholder="Tag name (e.g. High Priority)"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") handleAdd(); if (e.key === "Escape") setAdding(false); }}
            className="max-w-xs h-9 text-sm bg-white"
          />
          <div className="flex gap-1.5 ml-1">
            {PRESET_COLORS.map(c => (
              <button
                key={c}
                onClick={() => setNewColor(c)}
                className="w-5 h-5 rounded-full border-2 transition-transform hover:scale-110"
                style={{ backgroundColor: c, borderColor: newColor === c ? "#1e293b" : "transparent" }}
                title={colorLabel(c)}
              />
            ))}
          </div>
          <div className="flex gap-2 ml-auto">
            <Button size="sm" onClick={handleAdd} className="h-8">Create</Button>
            <Button size="sm" variant="ghost" onClick={() => setAdding(false)} className="h-8">Cancel</Button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
        {/* Column headers */}
        <div className="flex items-center px-5 py-2.5 bg-gray-50 border-b border-gray-100 text-[11px] font-bold uppercase tracking-wider text-gray-500">
          <div className="flex-1">
            <button onClick={() => toggleSort("name")} className="flex items-center gap-1 hover:text-gray-800 transition-colors">
              Tag Name <ArrowUpDown className="w-3 h-3" />
            </button>
          </div>
          <div className="w-28 text-center">
            <button onClick={() => toggleSort("count")} className="flex items-center gap-1 mx-auto hover:text-gray-800 transition-colors">
              Contacts <ArrowUpDown className="w-3 h-3" />
            </button>
          </div>
          <div className="w-36 text-right hidden md:block">
            <button onClick={() => toggleSort("date")} className="flex items-center gap-1 ml-auto hover:text-gray-800 transition-colors">
              Created <ArrowUpDown className="w-3 h-3" />
            </button>
          </div>
          <div className="w-20" />
        </div>

        {/* Rows */}
        <div className="divide-y divide-gray-50">
          {filtered.map(tag => {
            const col = hexToClasses(tag.color);
            return (
              <div key={tag.id} className="flex items-center px-5 py-3.5 group hover:bg-gray-50/60 transition-colors">
                <div className="flex-1 flex items-center gap-3 min-w-0">
                  <ColorSwatch color={tag.color} />
                  <div>
                    <span
                      className="inline-flex items-center text-sm font-semibold px-2.5 py-0.5 rounded-full border"
                      style={{ backgroundColor: col.bg, color: col.text, borderColor: col.border }}
                    >
                      {tag.name}
                    </span>
                    <div className="text-[10px] text-gray-400 font-mono mt-0.5">{"{{contact.tags}}"} includes "{tag.name}"</div>
                  </div>
                </div>
                <div className="w-28 text-center">
                  <span className="text-sm font-semibold text-gray-700">{tag.count}</span>
                  <span className="text-xs text-gray-400 ml-1">contact{tag.count !== 1 ? "s" : ""}</span>
                </div>
                <div className="w-36 text-right text-xs text-gray-400 hidden md:block">{formatDate(tag.createdAt)}</div>
                <div className="w-20 flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => openEdit(tag)} className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-400 hover:text-blue-600 transition-colors">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => setDeleteTarget(tag)} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="py-14 text-center">
              <Tag className="w-10 h-10 mx-auto mb-3 text-gray-200" />
              <p className="text-sm font-medium text-gray-500">{search ? "No tags match your search" : "No tags yet"}</p>
              {!search && (
                <Button onClick={openAdd} size="sm" variant="outline" className="mt-3 gap-2">
                  <Plus className="w-4 h-4" /> Create First Tag
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        {filtered.length > 0 && (
          <div className="px-5 py-2.5 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
            <span className="text-[11px] text-gray-400">{filtered.length} tag{filtered.length !== 1 ? "s" : ""} shown</span>
            <span className="text-[11px] text-gray-400">Tags are applied to contacts and can be used in workflows, smart lists, and filters.</span>
          </div>
        )}
      </div>

      {/* ── Edit Dialog ── */}
      <Sheet open={editTarget !== null} onOpenChange={open => !open && setEditTarget(null)}>
        <SheetContent className="w-[400px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle>Edit Tag</SheetTitle>
          </SheetHeader>
          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-700">Tag Name</Label>
              <Input
                value={editName}
                onChange={e => setEditName(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleEdit()}
                autoFocus
              />
              {/* Preview */}
              {editName && (
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-[11px] text-gray-400">Preview:</span>
                  <span
                    className="text-xs font-semibold px-2.5 py-0.5 rounded-full border"
                    style={{ backgroundColor: hexToClasses(editColor).bg, color: editColor, borderColor: hexToClasses(editColor).border }}
                  >
                    {editName}
                  </span>
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-gray-700">Color</Label>
              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map(c => (
                  <button
                    key={c}
                    onClick={() => setEditColor(c)}
                    className="w-7 h-7 rounded-full border-2 transition-all hover:scale-110 flex items-center justify-center"
                    style={{ backgroundColor: c, borderColor: editColor === c ? "#1e293b" : "transparent" }}
                  >
                    {editColor === c && <Check className="w-3 h-3 text-white" />}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button onClick={handleEdit}>Save Changes</Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Delete Confirm Dialog ── */}
      <Sheet open={deleteTarget !== null} onOpenChange={open => !open && setDeleteTarget(null)}>
        <SheetContent className="w-[400px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle>Delete Tag?</SheetTitle>
          </SheetHeader>
          <div className="py-2 space-y-3">
            <p className="text-sm text-gray-600">
              Delete <span className="font-semibold">"{deleteTarget?.name}"</span>?
              {deleteTarget && deleteTarget.count > 0 && (
                <> This tag is currently applied to <span className="font-semibold text-amber-600">{deleteTarget.count} contact{deleteTarget.count !== 1 ? "s" : ""}</span>.</>
              )}
            </p>
            {deleteTarget && deleteTarget.count > 0 && (
              <div className="bg-amber-50 border border-amber-100 rounded-xl px-3.5 py-2.5 text-xs text-amber-800 leading-relaxed">
                The tag will be removed from all contacts that currently have it applied.
              </div>
            )}
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete}>Delete Tag</Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ─── ColorSwatch ───────────────────────────────────────────────────────────────

function ColorSwatch({ color, size = "sm" }: { color: string; size?: "sm" | "lg" }) {
  return (
    <div
      className={cn("rounded-full shrink-0", size === "lg" ? "w-5 h-5" : "w-4 h-4")}
      style={{ backgroundColor: color }}
    />
  );
}
