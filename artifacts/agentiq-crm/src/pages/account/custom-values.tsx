import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Trash2, FolderPlus, ChevronRight, ChevronDown, Search,
  Pencil, MoreHorizontal, Copy, Check, Hash, User, Calendar,
  Building2, MessageSquare, Globe, Info,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ─── System Merge Tags ────────────────────────────────────────────────────────

interface SystemTag { label: string; tag: string }
interface SystemGroup { id: string; name: string; icon: React.ReactNode; color: string; tags: SystemTag[] }

const SYSTEM_GROUPS: SystemGroup[] = [
  {
    id: "contact", name: "Contact", icon: <User className="w-4 h-4" />, color: "blue",
    tags: [
      { label: "Full Name",      tag: "{{contact.name}}" },
      { label: "First Name",     tag: "{{contact.first_name}}" },
      { label: "Last Name",      tag: "{{contact.last_name}}" },
      { label: "Email",          tag: "{{contact.email}}" },
      { label: "Phone",          tag: "{{contact.phone}}" },
      { label: "Phone (Raw)",    tag: "{{contact.phone_raw}}" },
      { label: "Company Name",   tag: "{{contact.company_name}}" },
      { label: "Full Address",   tag: "{{contact.full_address}}" },
      { label: "Address Line 1", tag: "{{contact.address1}}" },
      { label: "City",           tag: "{{contact.city}}" },
      { label: "State",          tag: "{{contact.state}}" },
      { label: "Postal Code",    tag: "{{contact.postal_code}}" },
      { label: "Time Zone",      tag: "{{contact.timezone}}" },
      { label: "Date of Birth",  tag: "{{contact.date_of_birth}}" },
      { label: "Source",         tag: "{{contact.source}}" },
      { label: "Website",        tag: "{{contact.website}}" },
    ],
  },
  {
    id: "user", name: "User / Agent", icon: <MessageSquare className="w-4 h-4" />, color: "violet",
    tags: [
      { label: "Full Name",           tag: "{{user.name}}" },
      { label: "First Name",          tag: "{{user.first_name}}" },
      { label: "Last Name",           tag: "{{user.last_name}}" },
      { label: "Email",               tag: "{{user.email}}" },
      { label: "Phone",               tag: "{{user.phone}}" },
      { label: "Email Signature",     tag: "{{user.email_signature}}" },
      { label: "Calendar Link",       tag: "{{user.calendar_link}}" },
      { label: "Twilio Phone",        tag: "{{user.twilio_phone_number}}" },
      { label: "Twilio Phone (Raw)",  tag: "{{user.twilio_phone_number_raw}}" },
    ],
  },
  {
    id: "appointment", name: "Appointment", icon: <Calendar className="w-4 h-4" />, color: "amber",
    tags: [
      { label: "Title",          tag: "{{appointment.title}}" },
      { label: "Start Date/Time",tag: "{{appointment.start_time}}" },
      { label: "Start Date",     tag: "{{appointment.only_start_date}}" },
      { label: "Start Time",     tag: "{{appointment.only_start_time}}" },
      { label: "End Date/Time",  tag: "{{appointment.end_time}}" },
      { label: "End Date",       tag: "{{appointment.only_end_date}}" },
      { label: "End Time",       tag: "{{appointment.only_end_time}}" },
      { label: "Day of Week",    tag: "{{appointment.day_of_week}}" },
    ],
  },
  {
    id: "account", name: "Account / Business", icon: <Building2 className="w-4 h-4" />, color: "emerald",
    tags: [
      { label: "Business Name",    tag: "{{account.name}}" },
      { label: "Business Email",   tag: "{{account.email}}" },
      { label: "Business Phone",   tag: "{{account.phone}}" },
      { label: "Business Address", tag: "{{account.address}}" },
      { label: "Business City",    tag: "{{account.city}}" },
      { label: "Business State",   tag: "{{account.state}}" },
      { label: "Business Website", tag: "{{account.website}}" },
      { label: "Business Logo",    tag: "{{account.logo_url}}" },
    ],
  },
];

const GROUP_COLOR: Record<string, { pill: string; icon: string; header: string }> = {
  blue:    { pill: "bg-blue-50 text-blue-700 border-blue-200",    icon: "bg-blue-100 text-blue-600",    header: "bg-blue-50 border-blue-100" },
  violet:  { pill: "bg-violet-50 text-violet-700 border-violet-200", icon: "bg-violet-100 text-violet-600", header: "bg-violet-50 border-violet-100" },
  amber:   { pill: "bg-amber-50 text-amber-700 border-amber-200",  icon: "bg-amber-100 text-amber-600",  header: "bg-amber-50 border-amber-100" },
  emerald: { pill: "bg-emerald-50 text-emerald-700 border-emerald-200", icon: "bg-emerald-100 text-emerald-600", header: "bg-emerald-50 border-emerald-100" },
};

// ─── Custom Value Types ───────────────────────────────────────────────────────

interface CustomValue {
  id: number;
  name: string;
  key: string;
  value: string;
  folderId: number;
}

interface ValueFolder {
  id: number;
  name: string;
}

function toKey(name: string) {
  return name.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
}
function mergeTag(key: string) {
  return `{{custom_values.${key}}}`;
}

// ─── Seed Data ────────────────────────────────────────────────────────────────

const INITIAL_FOLDERS: ValueFolder[] = [
  { id: 1, name: "Business Info" },
  { id: 2, name: "Branding" },
  { id: 3, name: "Support & Contact" },
];

const INITIAL_VALUES: CustomValue[] = [
  { id: 1, name: "Company Name",       key: "company_name",       value: "Houston HVAC Co.",         folderId: 1 },
  { id: 2, name: "Business Address",   key: "business_address",   value: "1234 Main St, Houston TX 77001", folderId: 1 },
  { id: 3, name: "Business Hours",     key: "business_hours",     value: "Mon–Fri 8am–6pm, Sat 9am–2pm", folderId: 1 },
  { id: 4, name: "Primary Color",      key: "primary_color",      value: "#1D4ED8",                  folderId: 2 },
  { id: 5, name: "Logo URL",           key: "logo_url",           value: "https://example.com/logo.png", folderId: 2 },
  { id: 6, name: "Tagline",            key: "tagline",            value: "Your comfort is our mission", folderId: 2 },
  { id: 7, name: "Support Email",      key: "support_email",      value: "support@houstonhvac.com",   folderId: 3 },
  { id: 8, name: "Support Phone",      key: "support_phone",      value: "(713) 555-0199",            folderId: 3 },
  { id: 9, name: "Review Link",        key: "review_link",        value: "https://g.page/r/houstonhvac/review", folderId: 3 },
];

// ─── Copy Button ──────────────────────────────────────────────────────────────

function CopyBtn({ text, className }: { text: string; className?: string }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  function handleCopy(e: React.MouseEvent) {
    e.stopPropagation();
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    toast({ title: "Copied!", description: text });
    setTimeout(() => setCopied(false), 1800);
  }
  return (
    <button
      onClick={handleCopy}
      className={cn("p-1.5 rounded-lg transition-colors shrink-0", className)}
      title="Copy merge tag"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface ValueForm {
  name: string;
  value: string;
  folderId: string;
}

const emptyForm = (): ValueForm => ({ name: "", value: "", folderId: "" });

export function AccountCustomValues({ accountId: _accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [values, setValues]   = useState<CustomValue[]>(INITIAL_VALUES);
  const [folders, setFolders] = useState<ValueFolder[]>(INITIAL_FOLDERS);

  const [search, setSearch]               = useState("");
  const [collapsed, setCollapsed]         = useState<Set<number>>(new Set());
  const [sysCollapsed, setSysCollapsed]   = useState<Set<string>>(new Set(SYSTEM_GROUPS.map(g => g.id)));
  const [showSystem, setShowSystem]       = useState(false);

  const [valueDialog, setValueDialog]     = useState<"add" | "edit" | null>(null);
  const [editTarget, setEditTarget]       = useState<CustomValue | null>(null);
  const [form, setForm]                   = useState<ValueForm>(emptyForm());

  const [folderDialog, setFolderDialog]   = useState(false);
  const [folderName, setFolderName]       = useState("");
  const [deleteFolderTarget, setDeleteFolderTarget] = useState<ValueFolder | null>(null);
  const [deleteValueTarget, setDeleteValueTarget]   = useState<CustomValue | null>(null);

  // ── Derived ───────────────────────────────────────────────────────────────

  const filteredFolders = folders.map(folder => ({
    folder,
    folderValues: values.filter(v =>
      v.folderId === folder.id &&
      (!search || v.name.toLowerCase().includes(search.toLowerCase()) || v.key.includes(search.toLowerCase()) || v.value.toLowerCase().includes(search.toLowerCase()))
    ),
  })).filter(({ folderValues, folder }) =>
    !search || folderValues.length > 0 || folder.name.toLowerCase().includes(search.toLowerCase())
  );

  const uncategorized = values.filter(v =>
    !folders.find(f => f.id === v.folderId) &&
    (!search || v.name.toLowerCase().includes(search.toLowerCase()))
  );

  // ── Folder toggle ─────────────────────────────────────────────────────────

  function toggleCollapse(id: number) {
    setCollapsed(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  function toggleSysCollapse(id: string) {
    setSysCollapsed(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  // ── Value CRUD ────────────────────────────────────────────────────────────

  function openAdd() {
    setEditTarget(null);
    setForm(emptyForm());
    setValueDialog("add");
  }

  function openEdit(v: CustomValue) {
    setEditTarget(v);
    setForm({ name: v.name, value: v.value, folderId: String(v.folderId) });
    setValueDialog("edit");
  }

  function handleSaveValue() {
    if (!form.name.trim()) {
      toast({ title: "Name required", variant: "destructive" }); return;
    }
    if (!form.value.trim()) {
      toast({ title: "Value required", variant: "destructive" }); return;
    }
    const key = toKey(form.name);
    const folderId = parseInt(form.folderId) || (folders[0]?.id ?? 0);

    if (valueDialog === "edit" && editTarget) {
      setValues(vs => vs.map(v => v.id === editTarget.id
        ? { ...v, name: form.name, key, value: form.value, folderId }
        : v
      ));
      toast({ title: "Value updated", description: `"${form.name}" has been updated.` });
    } else {
      const existing = values.find(v => v.key === key);
      if (existing) {
        toast({ title: "Duplicate key", description: `A value with key "${key}" already exists.`, variant: "destructive" }); return;
      }
      setValues(vs => [...vs, { id: Date.now(), name: form.name, key, value: form.value, folderId }]);
      toast({ title: "Value created", description: `"${form.name}" has been added.` });
    }
    setValueDialog(null);
  }

  function handleDeleteValue() {
    if (!deleteValueTarget) return;
    setValues(vs => vs.filter(v => v.id !== deleteValueTarget.id));
    toast({ title: "Value deleted", description: `"${deleteValueTarget.name}" has been removed.` });
    setDeleteValueTarget(null);
  }

  // ── Folder CRUD ───────────────────────────────────────────────────────────

  function handleAddFolder() {
    if (!folderName.trim()) { toast({ title: "Folder name required", variant: "destructive" }); return; }
    setFolders(fs => [...fs, { id: Date.now(), name: folderName }]);
    toast({ title: "Folder created", description: `"${folderName}" has been added.` });
    setFolderDialog(false);
    setFolderName("");
  }

  function handleDeleteFolder(folder: ValueFolder) {
    setValues(vs => vs.filter(v => v.folderId !== folder.id));
    setFolders(fs => fs.filter(f => f.id !== folder.id));
    setDeleteFolderTarget(null);
    toast({ title: "Folder deleted", description: `"${folder.name}" and its values have been removed.` });
  }

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-1">
        <span>Settings</span>
        <ChevronRight className="w-3 h-3" />
        <span className="text-gray-700 font-medium">Custom Values</span>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Custom Values</h1>
          <p className="text-sm text-gray-500 mt-0.5">Store reusable data values and reference them anywhere with merge tags.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => { setFolderName(""); setFolderDialog(true); }} className="gap-2 h-9">
            <FolderPlus className="w-4 h-4" /> Add Folder
          </Button>
          <Button onClick={openAdd} className="gap-2 h-9">
            <Plus className="w-4 h-4" /> Add Custom Value
          </Button>
        </div>
      </div>

      {/* Info callout */}
      <div className="flex items-start gap-3 bg-blue-50 border border-blue-100 rounded-xl px-4 py-3">
        <Info className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
        <p className="text-xs text-blue-700 leading-relaxed">
          Custom values are reusable data placeholders you can reference in emails, workflows, messages, and funnels.
          Use merge tags like <span className="font-mono bg-blue-100 px-1 py-0.5 rounded">{"{{custom_values.company_name}}"}</span> to auto-fill content.
          Updating a value here updates it everywhere it's used.
        </p>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <Input className="pl-9 h-9 text-sm" placeholder="Search custom values..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {/* Custom Values */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">
            Your Custom Values
            <span className="ml-2 text-[11px] font-bold text-gray-400 normal-case">({values.length})</span>
          </h2>
        </div>

        {filteredFolders.map(({ folder, folderValues }) => (
          <ValueFolderBlock
            key={folder.id}
            folder={folder}
            values={folderValues}
            collapsed={collapsed.has(folder.id)}
            onToggle={() => toggleCollapse(folder.id)}
            onEdit={openEdit}
            onDelete={v => setDeleteValueTarget(v)}
            onDeleteFolder={() => setDeleteFolderTarget(folder)}
          />
        ))}

        {uncategorized.length > 0 && (
          <ValueFolderBlock
            key="__uncategorized"
            folder={{ id: 0, name: "Uncategorized" }}
            values={uncategorized}
            collapsed={collapsed.has(0)}
            onToggle={() => toggleCollapse(0)}
            onEdit={openEdit}
            onDelete={v => setDeleteValueTarget(v)}
            onDeleteFolder={() => {}}
            hideDelete
          />
        )}

        {filteredFolders.length === 0 && uncategorized.length === 0 && (
          <div className="py-16 text-center bg-white border border-dashed border-gray-200 rounded-xl">
            <Hash className="w-10 h-10 mx-auto mb-3 text-gray-200" />
            {search ? (
              <p className="text-sm font-medium text-gray-500">No values match your search</p>
            ) : (
              <>
                <p className="text-sm font-semibold text-gray-600">No custom values yet</p>
                <p className="text-xs text-gray-400 mt-1 mb-4">Create values to reuse across emails, workflows, and messages.</p>
                <Button onClick={openAdd} size="sm" className="gap-2">
                  <Plus className="w-4 h-4" /> Add Custom Value
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {/* System Merge Tags Reference */}
      <div className="mt-8">
        <button
          onClick={() => setShowSystem(s => !s)}
          className="flex items-center gap-2 text-sm font-bold text-gray-700 uppercase tracking-wide mb-3 hover:text-gray-900 transition-colors"
        >
          {showSystem ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          System Merge Tags Reference
          <span className="text-[11px] font-semibold text-gray-400 normal-case">({SYSTEM_GROUPS.reduce((a, g) => a + g.tags.length, 0)} tags)</span>
        </button>

        {showSystem && (
          <div className="space-y-3">
            <p className="text-xs text-gray-400 -mt-1">
              These are built-in merge tags available in every sub-account. They reference live data from contacts, users, and appointments — no setup required.
            </p>
            {SYSTEM_GROUPS.map(group => {
              const c = GROUP_COLOR[group.color];
              const isOpen = !sysCollapsed.has(group.id);
              return (
                <div key={group.id} className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                  <button
                    onClick={() => toggleSysCollapse(group.id)}
                    className={cn("w-full flex items-center gap-2.5 px-4 py-3 text-left transition-colors hover:opacity-90", c.header)}
                  >
                    <span className={cn("p-1.5 rounded-lg shrink-0", c.icon)}>{group.icon}</span>
                    <span className="font-semibold text-sm text-gray-800 flex-1">{group.name}</span>
                    <span className={cn("text-[11px] font-bold px-2 py-0.5 rounded-full border", c.pill)}>{group.tags.length} tags</span>
                    {isOpen ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
                  </button>
                  {isOpen && (
                    <div className="divide-y divide-gray-50 border-t border-gray-100">
                      {group.tags.map(t => (
                        <div key={t.tag} className="flex items-center gap-3 px-4 py-2.5 group hover:bg-gray-50/60 transition-colors">
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-gray-700">{t.label}</div>
                          </div>
                          <code className={cn("text-[11px] font-mono px-2.5 py-1 rounded-lg border", c.pill)}>{t.tag}</code>
                          <CopyBtn text={t.tag} className="opacity-0 group-hover:opacity-100 hover:bg-gray-100 text-gray-400 hover:text-gray-600" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Add / Edit Dialog ── */}
      <Sheet open={valueDialog !== null} onOpenChange={open => !open && setValueDialog(null)}>
        <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle>{valueDialog === "edit" ? "Edit Custom Value" : "Add Custom Value"}</SheetTitle>
          </SheetHeader>
          <div className="space-y-4 py-1">
            {/* Name */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-700">
                Name <span className="text-red-500">*</span>
              </Label>
              <Input
                placeholder="e.g. Company Phone"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                autoFocus
              />
              {form.name && (
                <div className="flex items-center gap-2">
                  <code className="text-[11px] font-mono bg-gray-100 px-2 py-1 rounded text-gray-600 flex-1">
                    {mergeTag(toKey(form.name))}
                  </code>
                  <CopyBtn text={mergeTag(toKey(form.name))} className="hover:bg-gray-100 text-gray-400 hover:text-gray-600" />
                </div>
              )}
            </div>

            {/* Value */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-700">
                Value <span className="text-red-500">*</span>
              </Label>
              <Textarea
                placeholder="e.g. (713) 555-0100"
                value={form.value}
                onChange={e => setForm(f => ({ ...f, value: e.target.value }))}
                rows={3}
                className="resize-none text-sm"
              />
              <p className="text-[11px] text-gray-400">This is the content that will be inserted wherever the merge tag is used.</p>
            </div>

            {/* Folder */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-700">Folder <span className="text-gray-400 font-normal">(optional)</span></Label>
              <Select value={form.folderId} onValueChange={v => setForm(f => ({ ...f, folderId: v }))}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Select a folder" />
                </SelectTrigger>
                <SelectContent>
                  {folders.map(fd => (
                    <SelectItem key={fd.id} value={String(fd.id)}>{fd.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setValueDialog(null)}>Cancel</Button>
            <Button onClick={handleSaveValue}>{valueDialog === "edit" ? "Save Changes" : "Add Value"}</Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Add Folder Dialog ── */}
      <Sheet open={folderDialog} onOpenChange={setFolderDialog}>
        <SheetContent className="w-[400px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle>New Folder</SheetTitle>
          </SheetHeader>
          <div className="py-2 space-y-1.5">
            <Label className="text-xs font-semibold text-gray-700">Folder Name</Label>
            <Input
              placeholder="e.g. Branding, Legal, Support"
              value={folderName}
              onChange={e => setFolderName(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleAddFolder()}
              autoFocus
            />
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setFolderDialog(false)}>Cancel</Button>
            <Button onClick={handleAddFolder}>Create Folder</Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Delete Folder Confirm ── */}
      <Sheet open={deleteFolderTarget !== null} onOpenChange={open => !open && setDeleteFolderTarget(null)}>
        <SheetContent className="w-[400px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0"><SheetTitle>Delete Folder?</SheetTitle></SheetHeader>
          <div className="py-2">
            <p className="text-sm text-gray-600">
              Deleting <span className="font-semibold">"{deleteFolderTarget?.name}"</span> will permanently remove all values inside it. This cannot be undone.
            </p>
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setDeleteFolderTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteFolderTarget && handleDeleteFolder(deleteFolderTarget)}>
              Delete Folder & Values
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Delete Value Confirm ── */}
      <Sheet open={deleteValueTarget !== null} onOpenChange={open => !open && setDeleteValueTarget(null)}>
        <SheetContent className="w-[400px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0"><SheetTitle>Delete Custom Value?</SheetTitle></SheetHeader>
          <div className="py-2 space-y-2">
            <p className="text-sm text-gray-600">
              Are you sure you want to delete <span className="font-semibold">"{deleteValueTarget?.name}"</span>?
            </p>
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
              Any emails, workflows, or messages referencing <code className="font-mono">{deleteValueTarget ? mergeTag(deleteValueTarget.key) : ""}</code> will display a blank value after deletion.
            </p>
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setDeleteValueTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteValue}>Delete Value</Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ─── ValueFolderBlock ─────────────────────────────────────────────────────────

function ValueFolderBlock({
  folder, values, collapsed, onToggle, onEdit, onDelete, onDeleteFolder, hideDelete,
}: {
  folder: ValueFolder; values: CustomValue[]; collapsed: boolean;
  onToggle: () => void; onEdit: (v: CustomValue) => void;
  onDelete: (v: CustomValue) => void; onDeleteFolder: () => void;
  hideDelete?: boolean;
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
      <div
        className="flex items-center gap-2.5 px-4 py-3 cursor-pointer hover:bg-gray-50 transition-colors select-none"
        onClick={onToggle}
      >
        {collapsed
          ? <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
          : <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
        }
        <span className="font-semibold text-sm text-gray-800 flex-1">{folder.name}</span>
        <span className="text-[11px] font-semibold bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
          {values.length}
        </span>
        {!hideDelete && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-400 hover:text-gray-600 transition-colors ml-1" onClick={e => e.stopPropagation()}>
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onDeleteFolder} className="gap-2 text-red-600 focus:text-red-600 focus:bg-red-50 cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" /> Delete Folder
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {!collapsed && (
        <>
          {values.length === 0 ? (
            <div className="px-5 pb-4 pt-1 text-xs text-gray-400 border-t border-gray-100">No values in this folder yet.</div>
          ) : (
            <div className="divide-y divide-gray-50 border-t border-gray-100">
              {values.map(v => <ValueRow key={v.id} value={v} onEdit={onEdit} onDelete={onDelete} />)}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─── ValueRow ─────────────────────────────────────────────────────────────────

function ValueRow({ value, onEdit, onDelete }: {
  value: CustomValue; onEdit: (v: CustomValue) => void; onDelete: (v: CustomValue) => void;
}) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  function handleCopyTag(e: React.MouseEvent) {
    e.stopPropagation();
    navigator.clipboard.writeText(mergeTag(value.key)).catch(() => {});
    setCopied(true);
    toast({ title: "Copied!", description: mergeTag(value.key) });
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="flex items-center gap-3 px-4 py-3.5 group hover:bg-gray-50/60 transition-colors">
      <div className="p-1.5 bg-gray-100 text-gray-500 rounded-md shrink-0">
        <Hash className="w-3.5 h-3.5" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-gray-800">{value.name}</span>
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <code className="text-[11px] text-gray-400 font-mono">{mergeTag(value.key)}</code>
          <button onClick={handleCopyTag} className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-gray-600 transition-all" title="Copy merge tag">
            {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
          </button>
        </div>
      </div>
      <div className="text-sm text-gray-500 max-w-[220px] truncate text-right flex-shrink-0" title={value.value}>
        {value.value}
      </div>
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity ml-2">
        <button onClick={() => onEdit(value)} className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-400 hover:text-blue-600 transition-colors" title="Edit">
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => onDelete(value)} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors" title="Delete">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
