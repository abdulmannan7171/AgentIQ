import { useState, useEffect } from "react";
import { loadCustomFields, saveCustomFields, DEFAULT_FOLDERS, DEFAULT_FIELDS } from "@/lib/custom-fields-store";
import type { CustomField as CustomFieldDef, CustomFieldFolder } from "@/lib/custom-fields-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Trash2, GripVertical, FolderPlus, ChevronRight, ChevronDown, Search,
  Pencil, MoreHorizontal, Type, AlignLeft, List, Hash, Phone, DollarSign,
  ChevronDown as DropdownIcon, CheckSquare, Circle, CalendarDays,
  Upload, PenLine, Mail, Link, Info, X,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────

export type FieldType =
  | "text" | "textarea" | "list" | "number" | "phone" | "email"
  | "monetary" | "url" | "dropdown" | "dropdown_multi" | "radio"
  | "checkbox" | "date" | "file" | "signature";

export type ObjectType = "contact" | "opportunity";

interface FieldOption { id: number; label: string; value: string }

interface CustomField {
  id: number;
  name: string;
  key: string;
  type: FieldType;
  folderId: number;
  object: ObjectType;
  placeholder?: string;
  prefillValue?: string;
  required?: boolean;
  options?: FieldOption[];
}

interface Folder {
  id: number;
  name: string;
  object: ObjectType;
}

// ─── Field Type Registry ─────────────────────────────────────────────────────

interface FieldTypeDef {
  value: FieldType;
  label: string;
  desc: string;
  icon: React.ReactNode;
  group: string;
  hasOptions: boolean;
}

const FIELD_TYPE_DEFS: FieldTypeDef[] = [
  { value: "text",          label: "Single Line",       desc: "Short text answer",              icon: <Type className="w-4 h-4" />,          group: "Text",    hasOptions: false },
  { value: "textarea",      label: "Multi-Line",        desc: "Long text / paragraph",          icon: <AlignLeft className="w-4 h-4" />,      group: "Text",    hasOptions: false },
  { value: "list",          label: "Text Box List",     desc: "Multiple text entries",          icon: <List className="w-4 h-4" />,           group: "Text",    hasOptions: false },
  { value: "number",        label: "Number",            desc: "Numeric value",                  icon: <Hash className="w-4 h-4" />,           group: "Values",  hasOptions: false },
  { value: "phone",         label: "Phone",             desc: "Phone number",                   icon: <Phone className="w-4 h-4" />,          group: "Values",  hasOptions: false },
  { value: "monetary",      label: "Monetary",          desc: "Currency / dollar amount",       icon: <DollarSign className="w-4 h-4" />,     group: "Values",  hasOptions: false },
  { value: "email",         label: "Email",             desc: "Email address",                  icon: <Mail className="w-4 h-4" />,           group: "Values",  hasOptions: false },
  { value: "url",           label: "URL",               desc: "Web link / website",             icon: <Link className="w-4 h-4" />,           group: "Values",  hasOptions: false },
  { value: "dropdown",      label: "Dropdown (Single)", desc: "Select one option",              icon: <DropdownIcon className="w-4 h-4" />,   group: "Choices", hasOptions: true  },
  { value: "dropdown_multi",label: "Dropdown (Multi)",  desc: "Select multiple options",        icon: <DropdownIcon className="w-4 h-4" />,   group: "Choices", hasOptions: true  },
  { value: "radio",         label: "Radio Select",      desc: "Pick one — shown as radio",      icon: <Circle className="w-4 h-4" />,         group: "Choices", hasOptions: true  },
  { value: "checkbox",      label: "Checkbox",          desc: "True/false or multiple checks",  icon: <CheckSquare className="w-4 h-4" />,    group: "Choices", hasOptions: true  },
  { value: "date",          label: "Date Picker",       desc: "Calendar date selection",        icon: <CalendarDays className="w-4 h-4" />,   group: "Date",    hasOptions: false },
  { value: "file",          label: "File Upload",       desc: "Attach documents or images",     icon: <Upload className="w-4 h-4" />,         group: "Other",   hasOptions: false },
  { value: "signature",     label: "Signature",         desc: "Collect digital signature",      icon: <PenLine className="w-4 h-4" />,        group: "Other",   hasOptions: false },
];

const GROUP_ORDER = ["Text", "Values", "Choices", "Date", "Other"];
const GROUP_COLORS: Record<string, string> = {
  Text:    "bg-blue-50 text-blue-700 border-blue-200",
  Values:  "bg-emerald-50 text-emerald-700 border-emerald-200",
  Choices: "bg-violet-50 text-violet-700 border-violet-200",
  Date:    "bg-amber-50 text-amber-700 border-amber-200",
  Other:   "bg-gray-50 text-gray-700 border-gray-200",
};
const GROUP_ICON_BG: Record<string, string> = {
  Text:    "bg-blue-100 text-blue-600",
  Values:  "bg-emerald-100 text-emerald-600",
  Choices: "bg-violet-100 text-violet-600",
  Date:    "bg-amber-100 text-amber-600",
  Other:   "bg-gray-100 text-gray-500",
};

function getTypeDef(type: FieldType): FieldTypeDef {
  return FIELD_TYPE_DEFS.find(t => t.value === type)!;
}
function toKey(name: string) {
  return name.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
}
function mergeField(obj: ObjectType, key: string) {
  return `{{${obj}.${key}}}`;
}

// ─── Seed Data ────────────────────────────────────────────────────────────────

const INITIAL_FOLDERS: Folder[] = [
  { id: 1, name: "General Info",     object: "contact" },
  { id: 2, name: "Service Details",  object: "contact" },
  { id: 3, name: "Deal Info",        object: "opportunity" },
  { id: 4, name: "Property Details", object: "opportunity" },
];

const INITIAL_FIELDS: CustomField[] = [
  { id: 1, name: "Lead Source",        key: "lead_source",        type: "dropdown", folderId: 1, object: "contact",     options: [{ id:1, label:"Website", value:"website" },{ id:2, label:"Referral", value:"referral" },{ id:3, label:"Facebook Ad", value:"facebook_ad" },{ id:4, label:"Google Ad", value:"google_ad" }] },
  { id: 2, name: "Preferred Contact",  key: "preferred_contact",  type: "radio",    folderId: 1, object: "contact",     options: [{ id:1, label:"Phone", value:"phone" },{ id:2, label:"Email", value:"email" },{ id:3, label:"SMS", value:"sms" }] },
  { id: 3, name: "Service Type",       key: "service_type",       type: "dropdown", folderId: 2, object: "contact",     options: [{ id:1, label:"HVAC Install", value:"install" },{ id:2, label:"Repair", value:"repair" },{ id:3, label:"Maintenance", value:"maintenance" }] },
  { id: 4, name: "Property Size (sqft)",key: "property_size",     type: "number",   folderId: 2, object: "contact",     placeholder: "e.g. 2500" },
  { id: 5, name: "Notes",              key: "notes",              type: "textarea",  folderId: 2, object: "contact" },
  { id: 6, name: "Budget Range",       key: "budget_range",       type: "monetary",  folderId: 3, object: "opportunity", placeholder: "Enter deal value" },
  { id: 7, name: "Decision Timeline",  key: "decision_timeline",  type: "dropdown",  folderId: 3, object: "opportunity", options: [{ id:1, label:"Within 1 week", value:"1w" },{ id:2, label:"1–4 weeks", value:"4w" },{ id:3, label:"1–3 months", value:"3m" },{ id:4, label:"3+ months", value:"3plus" }] },
  { id: 8, name: "Property Type",      key: "property_type",      type: "radio",     folderId: 4, object: "opportunity", options: [{ id:1, label:"Residential", value:"residential" },{ id:2, label:"Commercial", value:"commercial" }] },
  { id: 9, name: "Project Close Date", key: "project_close_date", type: "date",      folderId: 4, object: "opportunity" },
];

// ─── Form State ───────────────────────────────────────────────────────────────

interface FieldForm {
  name: string;
  type: FieldType | "";
  folderId: string;
  object: ObjectType;
  placeholder: string;
  prefillValue: string;
  required: boolean;
  options: FieldOption[];
}

const emptyForm = (object: ObjectType): FieldForm => ({
  name: "", type: "", folderId: "", object,
  placeholder: "", prefillValue: "", required: false, options: [],
});

// ─── Component ────────────────────────────────────────────────────────────────

export function AccountCustomFields({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [fields, setFields]   = useState<CustomField[]>(() => loadCustomFields(accountId).fields);
  const [folders, setFolders] = useState<Folder[]>(() => loadCustomFields(accountId).folders);

  useEffect(() => {
    saveCustomFields(accountId, { fields, folders });
  }, [fields, folders, accountId]);
  const [activeTab, setActiveTab] = useState<ObjectType>("contact");
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());

  // dialogs
  const [fieldDialog, setFieldDialog]   = useState<"add" | "edit" | null>(null);
  const [editTarget, setEditTarget]     = useState<CustomField | null>(null);
  const [step, setStep]                 = useState<1 | 2>(1);
  const [form, setForm]                 = useState<FieldForm>(emptyForm("contact"));
  const [folderDialog, setFolderDialog] = useState(false);
  const [folderName, setFolderName]     = useState("");
  const [deleteFolderTarget, setDeleteFolderTarget] = useState<Folder | null>(null);

  const typeDef = form.type ? getTypeDef(form.type as FieldType) : null;

  // ── Derived ──────────────────────────────────────────────────────────────

  const tabFolders = folders.filter(f => f.object === activeTab);
  const tabFields  = fields.filter(f => f.object === activeTab);

  const filteredFolders = tabFolders.map(folder => ({
    folder,
    folderFields: tabFields.filter(f =>
      f.folderId === folder.id &&
      (!search || f.name.toLowerCase().includes(search.toLowerCase()) || f.key.includes(search.toLowerCase()))
    ),
  })).filter(({ folderFields, folder }) =>
    !search || folderFields.length > 0 || folder.name.toLowerCase().includes(search.toLowerCase())
  );

  const uncategorizedFields = tabFields.filter(f =>
    !tabFolders.find(fd => fd.id === f.folderId) &&
    (!search || f.name.toLowerCase().includes(search.toLowerCase()))
  );

  // ── Folder toggle ────────────────────────────────────────────────────────

  function toggleCollapse(id: number) {
    setCollapsed(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  // ── Field actions ────────────────────────────────────────────────────────

  function openAdd() {
    setEditTarget(null);
    setForm(emptyForm(activeTab));
    setStep(1);
    setFieldDialog("add");
  }

  function openEdit(f: CustomField) {
    setEditTarget(f);
    setForm({
      name: f.name, type: f.type, folderId: String(f.folderId),
      object: f.object, placeholder: f.placeholder ?? "",
      prefillValue: f.prefillValue ?? "", required: f.required ?? false,
      options: f.options ? [...f.options.map(o => ({ ...o }))] : [],
    });
    setStep(2);
    setFieldDialog("edit");
  }

  function handleSaveField() {
    if (!form.name.trim()) {
      toast({ title: "Field name required", variant: "destructive" }); return;
    }
    if (!form.type) {
      toast({ title: "Select a field type", variant: "destructive" }); return;
    }
    const key = toKey(form.name);
    const folderId = parseInt(form.folderId) || (tabFolders[0]?.id ?? 0);

    if (fieldDialog === "edit" && editTarget) {
      setFields(fs => fs.map(f => f.id === editTarget.id
        ? { ...f, name: form.name, key, type: form.type as FieldType, folderId, placeholder: form.placeholder, prefillValue: form.prefillValue, required: form.required, options: form.options }
        : f
      ));
      toast({ title: "Field updated", description: `"${form.name}" has been updated.` });
    } else {
      setFields(fs => [...fs, {
        id: Date.now(), name: form.name, key, type: form.type as FieldType, folderId,
        object: form.object, placeholder: form.placeholder, prefillValue: form.prefillValue,
        required: form.required, options: form.options.length ? form.options : undefined,
      }]);
      toast({ title: "Field created", description: `"${form.name}" has been added.` });
    }
    setFieldDialog(null);
  }

  function handleDeleteField(id: number) {
    const f = fields.find(x => x.id === id);
    setFields(fs => fs.filter(x => x.id !== id));
    toast({ title: "Field removed", description: `"${f?.name}" has been deleted.` });
  }

  // ── Folder actions ────────────────────────────────────────────────────────

  function handleAddFolder() {
    if (!folderName.trim()) { toast({ title: "Folder name required", variant: "destructive" }); return; }
    const newFolder: Folder = { id: Date.now(), name: folderName, object: activeTab };
    setFolders(fs => [...fs, newFolder]);
    toast({ title: "Folder created", description: `"${folderName}" has been added.` });
    setFolderDialog(false);
    setFolderName("");
  }

  function handleDeleteFolder(folder: Folder) {
    setFields(fs => fs.filter(f => f.folderId !== folder.id));
    setFolders(fs => fs.filter(f => f.id !== folder.id));
    setDeleteFolderTarget(null);
    toast({ title: "Folder deleted", description: `"${folder.name}" and all its fields have been removed.` });
  }

  // ── Options helpers ───────────────────────────────────────────────────────

  function addOption() {
    setForm(f => ({ ...f, options: [...f.options, { id: Date.now(), label: "", value: "" }] }));
  }

  function updateOption(id: number, key: "label" | "value", val: string) {
    setForm(f => ({
      ...f,
      options: f.options.map(o => o.id === id
        ? { ...o, [key]: val, ...(key === "label" ? { value: toKey(val) } : {}) }
        : o
      ),
    }));
  }

  function removeOption(id: number) {
    setForm(f => ({ ...f, options: f.options.filter(o => o.id !== id) }));
  }

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-1">
        <span>Settings</span>
        <ChevronRight className="w-3 h-3" />
        <span className="text-gray-700 font-medium">Custom Fields</span>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Custom Fields</h1>
          <p className="text-sm text-gray-500 mt-0.5">Define custom data fields for contacts and opportunities.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => { setFolderName(""); setFolderDialog(true); }} className="gap-2 h-9">
            <FolderPlus className="w-4 h-4" /> Add Folder
          </Button>
          <Button onClick={openAdd} className="gap-2 h-9">
            <Plus className="w-4 h-4" /> Add Field
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1 w-fit">
        {([
          { id: "contact" as const, label: "Contact Fields" },
          { id: "opportunity" as const, label: "Opportunity Fields" },
        ]).map(tab => (
          <button
            key={tab.id}
            onClick={() => { setActiveTab(tab.id); setSearch(""); }}
            className={cn(
              "px-5 py-2 rounded-lg text-sm font-semibold transition-all",
              activeTab === tab.id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
            )}
          >
            {tab.label}
            <span className={cn("ml-2 text-[11px] px-1.5 py-0.5 rounded-full font-bold", activeTab === tab.id ? "bg-blue-100 text-blue-700" : "bg-gray-200 text-gray-500")}>
              {fields.filter(f => f.object === activeTab).length}
            </span>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <Input className="pl-9 h-9 text-sm" placeholder="Search fields..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {/* Folder list */}
      <div className="space-y-3">
        {filteredFolders.map(({ folder, folderFields }) => (
          <FolderBlock
            key={folder.id}
            folder={folder}
            fields={folderFields}
            collapsed={collapsed.has(folder.id)}
            onToggle={() => toggleCollapse(folder.id)}
            onEdit={openEdit}
            onDelete={handleDeleteField}
            onDeleteFolder={() => setDeleteFolderTarget(folder)}
            activeTab={activeTab}
          />
        ))}

        {uncategorizedFields.length > 0 && (
          <FolderBlock
            key="__uncategorized"
            folder={{ id: 0, name: "Uncategorized", object: activeTab }}
            fields={uncategorizedFields}
            collapsed={collapsed.has(0)}
            onToggle={() => toggleCollapse(0)}
            onEdit={openEdit}
            onDelete={handleDeleteField}
            onDeleteFolder={() => {}}
            hideDelete
            activeTab={activeTab}
          />
        )}

        {filteredFolders.length === 0 && uncategorizedFields.length === 0 && (
          <div className="py-16 text-center text-gray-400 bg-white border border-dashed border-gray-200 rounded-xl">
            <FolderPlus className="w-10 h-10 mx-auto mb-3 opacity-30" />
            {search ? (
              <p className="text-sm font-medium">No fields match your search</p>
            ) : (
              <>
                <p className="text-sm font-medium text-gray-600">No folders yet</p>
                <p className="text-xs text-gray-400 mt-1 mb-4">Create a folder to organize your custom fields.</p>
                <Button variant="outline" size="sm" onClick={() => setFolderDialog(true)} className="gap-2">
                  <FolderPlus className="w-4 h-4" /> Add Folder
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Info callout */}
      <div className="flex items-start gap-3 bg-blue-50 border border-blue-100 rounded-xl px-4 py-3">
        <Info className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
        <p className="text-xs text-blue-700 leading-relaxed">
          Use <span className="font-semibold">Contact fields</span> for personal data (forms, workflows, smart lists).
          Use <span className="font-semibold">Opportunity fields</span> for deal-specific data (pipeline, deal cards).
          Reference fields with merge tags like <span className="font-mono bg-blue-100 px-1 py-0.5 rounded">{"{{contact.field_key}}"}</span>.
        </p>
      </div>

      {/* ── Add / Edit Field Dialog ── */}
      <Sheet open={fieldDialog !== null} onOpenChange={open => !open && setFieldDialog(null)}>
        <SheetContent className="w-[540px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <div className="flex items-center justify-between">
              <SheetTitle className="text-base font-bold">
                {fieldDialog === "edit" ? "Edit Field" : step === 1 ? "Choose Field Type" : "Field Details"}
              </SheetTitle>
              {fieldDialog === "add" && step === 2 && typeDef && (
                <span className={cn("text-[11px] font-semibold px-2.5 py-1 rounded-full border", GROUP_COLORS[typeDef.group])}>
                  {typeDef.label}
                </span>
              )}
            </div>
            {fieldDialog === "add" && (
              <div className="flex items-center gap-2 mt-3">
                {[1, 2].map(s => (
                  <div key={s} className="flex items-center gap-1">
                    <div className={cn("w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold transition-all", step >= s ? "bg-blue-600 text-white" : "bg-gray-200 text-gray-400")}>
                      {s}
                    </div>
                    <span className={cn("text-xs font-medium", step >= s ? "text-gray-700" : "text-gray-400")}>
                      {s === 1 ? "Choose Type" : "Field Details"}
                    </span>
                    {s < 2 && <ChevronRight className="w-3 h-3 text-gray-300" />}
                  </div>
                ))}
              </div>
            )}
          </SheetHeader>

          <div className="flex-1 overflow-y-auto">
            {/* Step 1 — pick field type */}
            {(fieldDialog === "add" && step === 1) && (
              <div className="px-6 py-5">
                {GROUP_ORDER.map(group => (
                  <div key={group} className="mb-5">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">{group}</div>
                    <div className="grid grid-cols-2 gap-2">
                      {FIELD_TYPE_DEFS.filter(t => t.group === group).map(t => (
                        <button
                          key={t.value}
                          onClick={() => { setForm(f => ({ ...f, type: t.value })); setStep(2); }}
                          className={cn(
                            "flex items-center gap-3 px-3.5 py-3 rounded-xl border-2 text-left transition-all hover:shadow-sm",
                            form.type === t.value
                              ? "border-blue-500 bg-blue-50"
                              : "border-gray-200 hover:border-gray-300 bg-white"
                          )}
                        >
                          <span className={cn("p-2 rounded-lg shrink-0", GROUP_ICON_BG[group])}>{t.icon}</span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-gray-800 leading-tight">{t.label}</div>
                            <div className="text-[11px] text-gray-400 leading-tight mt-0.5">{t.desc}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Step 2 (or edit) — field details */}
            {(fieldDialog === "edit" || (fieldDialog === "add" && step === 2)) && (
              <div className="px-6 py-5 space-y-5">
                {/* Object selector (add only) */}
                {fieldDialog === "add" && (
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold text-gray-700">Object <span className="text-red-500">*</span></Label>
                    <div className="grid grid-cols-2 gap-2">
                      {(["contact", "opportunity"] as const).map(obj => (
                        <button
                          key={obj}
                          onClick={() => setForm(f => ({ ...f, object: obj }))}
                          className={cn(
                            "px-4 py-2.5 rounded-xl border-2 text-sm font-semibold transition-all text-left",
                            form.object === obj ? "border-blue-500 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-500 hover:border-gray-300"
                          )}
                        >
                          {obj === "contact" ? "Contact" : "Opportunity"}
                          <p className="text-[11px] font-normal text-gray-400 mt-0.5">
                            {obj === "contact" ? "Forms, workflows, contact records" : "Pipeline, deal cards, opportunity records"}
                          </p>
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-gray-400">Object type cannot be changed after creation.</p>
                  </div>
                )}

                {/* Field name */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-700">Field Name <span className="text-red-500">*</span></Label>
                  <Input
                    placeholder="e.g. Service Type"
                    value={form.name}
                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                    autoFocus
                  />
                  {form.name && (
                    <p className="text-[11px] text-gray-400 font-mono">
                      Merge tag: {mergeField(form.object, toKey(form.name))}
                    </p>
                  )}
                </div>

                {/* Folder */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-700">Folder / Group</Label>
                  <Select value={form.folderId} onValueChange={v => setForm(f => ({ ...f, folderId: v }))}>
                    <SelectTrigger className="h-9 text-sm">
                      <SelectValue placeholder="Select folder (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      {folders.filter(fd => fd.object === form.object).map(fd => (
                        <SelectItem key={fd.id} value={String(fd.id)}>{fd.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Placeholder */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-700">Placeholder Text <span className="text-gray-400 font-normal">(optional)</span></Label>
                  <Input
                    placeholder="e.g. Enter your answer..."
                    value={form.placeholder}
                    onChange={e => setForm(f => ({ ...f, placeholder: e.target.value }))}
                  />
                </div>

                {/* Prefill value */}
                {!typeDef?.hasOptions && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-gray-700">Default / Prefill Value <span className="text-gray-400 font-normal">(optional)</span></Label>
                    <Input
                      placeholder="Default value shown in forms"
                      value={form.prefillValue}
                      onChange={e => setForm(f => ({ ...f, prefillValue: e.target.value }))}
                    />
                    <p className="text-[11px] text-gray-400">Automatically filled in forms unless the user changes it.</p>
                  </div>
                )}

                {/* Required toggle */}
                <div className="flex items-center justify-between bg-gray-50 border border-gray-100 rounded-xl px-4 py-3">
                  <div>
                    <div className="text-sm font-semibold text-gray-800">Required Field</div>
                    <div className="text-[11px] text-gray-400">Users must fill this out in forms and surveys.</div>
                  </div>
                  <Switch checked={form.required} onCheckedChange={v => setForm(f => ({ ...f, required: v }))} />
                </div>

                {/* Options (dropdown/radio/checkbox) */}
                {typeDef?.hasOptions && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold text-gray-700">Options</Label>
                      <Button size="sm" variant="outline" onClick={addOption} className="h-7 gap-1 text-xs">
                        <Plus className="w-3 h-3" /> Add Option
                      </Button>
                    </div>
                    {form.options.length === 0 ? (
                      <div className="text-center py-5 border border-dashed border-gray-200 rounded-xl text-xs text-gray-400">
                        No options yet — click "Add Option" to start
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                        {form.options.map((opt, idx) => (
                          <div key={opt.id} className="flex items-center gap-2">
                            <span className="text-[11px] text-gray-400 w-5 text-center shrink-0">{idx + 1}</span>
                            <Input
                              className="h-8 text-sm flex-1"
                              placeholder="Label (e.g. Website)"
                              value={opt.label}
                              onChange={e => updateOption(opt.id, "label", e.target.value)}
                            />
                            <Input
                              className="h-8 text-sm w-32 font-mono text-xs"
                              placeholder="value"
                              value={opt.value}
                              onChange={e => updateOption(opt.id, "value", e.target.value)}
                            />
                            <button onClick={() => removeOption(opt.id)} className="p-1.5 rounded hover:bg-red-50 text-gray-300 hover:text-red-500 transition-colors shrink-0">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="text-[11px] text-gray-400">Label is shown to users; value is stored in the database.</p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <div className="flex items-center justify-between w-full">
              <Button variant="outline" onClick={() => {
                if (fieldDialog === "add" && step === 2) setStep(1);
                else setFieldDialog(null);
              }}>
                {fieldDialog === "add" && step === 2 ? "Back" : "Cancel"}
              </Button>
              {(fieldDialog === "edit" || step === 2) && (
                <Button onClick={handleSaveField}>
                  {fieldDialog === "edit" ? "Save Changes" : "Create Field"}
                </Button>
              )}
            </div>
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
              placeholder="e.g. Budget Details"
              value={folderName}
              onChange={e => setFolderName(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleAddFolder()}
              autoFocus
            />
            <p className="text-[11px] text-gray-400">
              This folder will be created for <span className="font-semibold capitalize">{activeTab}</span> fields.
            </p>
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
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle>Delete Folder?</SheetTitle>
          </SheetHeader>
          <div className="py-2">
            <p className="text-sm text-gray-600">
              Deleting <span className="font-semibold">"{deleteFolderTarget?.name}"</span> will also permanently remove all fields inside it. This cannot be undone.
            </p>
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setDeleteFolderTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteFolderTarget && handleDeleteFolder(deleteFolderTarget)}>
              Delete Folder & Fields
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ─── FolderBlock ─────────────────────────────────────────────────────────────

function FolderBlock({
  folder, fields, collapsed, onToggle, onEdit, onDelete, onDeleteFolder, hideDelete, activeTab,
}: {
  folder: Folder; fields: CustomField[]; collapsed: boolean;
  onToggle: () => void; onEdit: (f: CustomField) => void;
  onDelete: (id: number) => void; onDeleteFolder: () => void;
  hideDelete?: boolean; activeTab: ObjectType;
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
      {/* Folder header */}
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
          {fields.length}
        </span>
        {!hideDelete && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-400 hover:text-gray-600 transition-colors ml-1"
                onClick={e => e.stopPropagation()}
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onDeleteFolder} className="gap-2 text-red-600 focus:text-red-600 focus:bg-red-50 cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" /> Delete Folder
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Fields list */}
      {!collapsed && (
        <>
          {fields.length === 0 ? (
            <div className="px-5 pb-4 pt-1 text-xs text-gray-400">No fields in this folder yet.</div>
          ) : (
            <div className="divide-y divide-gray-50 border-t border-gray-100">
              {fields.map(field => (
                <FieldRow
                  key={field.id}
                  field={field}
                  activeTab={activeTab}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─── FieldRow ─────────────────────────────────────────────────────────────────

function FieldRow({ field, activeTab, onEdit, onDelete }: {
  field: CustomField; activeTab: ObjectType;
  onEdit: (f: CustomField) => void; onDelete: (id: number) => void;
}) {
  const def = getTypeDef(field.type);
  return (
    <div className="flex items-center gap-3 px-4 py-3 group hover:bg-gray-50/60 transition-colors">
      <GripVertical className="w-4 h-4 text-gray-200 cursor-grab shrink-0" />
      {/* Type icon */}
      <div className={cn("p-1.5 rounded-md shrink-0", GROUP_ICON_BG[def.group])}>
        {def.icon}
      </div>
      {/* Field info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-gray-800">{field.name}</span>
          {field.required && (
            <span className="text-[10px] font-bold text-red-500 bg-red-50 px-1.5 py-0.5 rounded-full">Required</span>
          )}
        </div>
        <div className="text-[11px] text-gray-400 font-mono mt-0.5">{mergeField(activeTab, field.key)}</div>
      </div>
      {/* Type badge */}
      <span className={cn("text-[11px] font-semibold px-2.5 py-1 rounded-full border shrink-0", GROUP_COLORS[def.group])}>
        {def.label}
      </span>
      {/* Actions */}
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button onClick={() => onEdit(field)} className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-400 hover:text-blue-600 transition-colors">
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => onDelete(field.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
