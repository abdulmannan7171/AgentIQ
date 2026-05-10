import React, { useState, useCallback, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors,
  DragEndEvent, DragOverlay, DragStartEvent,
} from "@dnd-kit/core";
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Save, Eye, Plus, Trash2, ChevronUp, ChevronDown, GripVertical,
  Copy, Code2, Settings2, Palette, LayoutList, Undo2, Redo2, Check, X, ExternalLink,
  User, Mail, Phone, Calendar, MapPin, Building2, Globe, Type, AlignLeft,
  List, ChevronDown as ChevronDownIcon, CheckSquare, Circle, Star, Shield,
  FileText, UploadCloud, Hash, PenLine, Image, DollarSign, Folder, FolderOpen,
  Tag, MousePointer2, ToggleLeft, AlignCenter, AlignRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────
type FieldWidth = "full" | "half";
type FieldType =
  | "fullName" | "firstName" | "lastName" | "dob" | "phone" | "email"
  | "address" | "city" | "state" | "country" | "postalCode" | "organization" | "website"
  | "singleLine" | "multiLine" | "textBoxList"
  | "singleDropdown" | "multiDropdown" | "checkbox" | "radio"
  | "rating"
  | "textCustom" | "html" | "captcha" | "source" | "termsConditions" | "score"
  | "image" | "fileUpload" | "monetary" | "number" | "datePicker" | "signature";

interface FormField {
  id: string;
  type: FieldType;
  label: string;
  placeholder?: string;
  required: boolean;
  hidden?: boolean;
  width: FieldWidth;
  options?: string[];
  defaultValue?: string;
  helpText?: string;
  htmlContent?: string;
  rows?: number;
  maxRating?: number;
  fileAccept?: string;
}

interface FormStyle {
  bgColor: string;
  textColor: string;
  labelColor: string;
  inputBgColor: string;
  inputBorderColor: string;
  buttonBgColor: string;
  buttonTextColor: string;
  buttonBorderRadius: number;
  buttonAlign: "left" | "center" | "right" | "full";
  buttonText: string;
  fontFamily: string;
  padding: number;
  labelSize: number;
  inputBorderRadius: number;
  fullWidth: boolean;
}

interface FormSettings {
  onSubmit: "message" | "redirect";
  successMessage: string;
  redirectUrl: string;
  notificationEnabled: boolean;
  notificationEmail: string;
  notificationSubject: string;
  notifyLead: boolean;
  leadEmailField: string;
}

interface FormRow {
  id: number; account_id: number; name: string; description: string;
  fields: FormField[]; style: FormStyle; settings: FormSettings; status: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const uid = () => `${Date.now().toString(36)}_${Math.random().toString(36).slice(2,7)}`;
const deepClone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

const DEFAULT_STYLE: FormStyle = {
  bgColor: "#ffffff", textColor: "#374151", labelColor: "#111827",
  inputBgColor: "#ffffff", inputBorderColor: "#d1d5db",
  buttonBgColor: "#1e40af", buttonTextColor: "#ffffff", buttonBorderRadius: 6,
  buttonAlign: "center", buttonText: "Submit",
  fontFamily: "Arial, sans-serif", padding: 24, labelSize: 14, inputBorderRadius: 6, fullWidth: false,
};
const DEFAULT_SETTINGS: FormSettings = {
  onSubmit: "message", successMessage: "Thank you! We'll be in touch shortly.",
  redirectUrl: "", notificationEnabled: true,
  notificationEmail: "", notificationSubject: "New Form Submission",
  notifyLead: false, leadEmailField: "email",
};

// ─── Field categories ─────────────────────────────────────────────────────────
interface FieldDef { type: FieldType; label: string; icon: React.ElementType; badge?: string }
const FIELD_GROUPS: Array<{ label: string; fields: FieldDef[] }> = [
  { label: "Personal Info", fields: [
    { type: "fullName", label: "Full Name", icon: User },
    { type: "firstName", label: "First Name", icon: User },
    { type: "lastName", label: "Last Name", icon: User },
    { type: "dob", label: "Date of Birth", icon: Calendar },
    { type: "phone", label: "Phone", icon: Phone },
    { type: "email", label: "Email", icon: Mail },
  ]},
  { label: "Address", fields: [
    { type: "address", label: "Address", icon: MapPin },
    { type: "city", label: "City", icon: Building2 },
    { type: "state", label: "State", icon: MapPin },
    { type: "country", label: "Country", icon: Globe },
    { type: "postalCode", label: "Postal Code", icon: Hash },
    { type: "organization", label: "Organization", icon: Building2 },
    { type: "website", label: "Website", icon: Globe },
  ]},
  { label: "Text", fields: [
    { type: "singleLine", label: "Single Line", icon: Type },
    { type: "multiLine", label: "Multi Line", icon: AlignLeft },
    { type: "textBoxList", label: "Text Box List", icon: List },
  ]},
  { label: "Choice Elements", fields: [
    { type: "singleDropdown", label: "Single Dropdown", icon: ChevronDownIcon },
    { type: "multiDropdown", label: "Multi Dropdown", icon: ChevronDownIcon },
    { type: "checkbox", label: "Checkbox", icon: CheckSquare },
    { type: "radio", label: "Radio", icon: Circle },
  ]},
  { label: "Rating", fields: [
    { type: "rating", label: "Rating", icon: Star, badge: "New" },
  ]},
  { label: "Customized", fields: [
    { type: "textCustom", label: "Text", icon: Type },
    { type: "html", label: "Html", icon: Code2 },
    { type: "captcha", label: "Captcha", icon: Shield },
    { type: "source", label: "Source", icon: Tag },
    { type: "termsConditions", label: "T & C", icon: FileText },
    { type: "score", label: "Score", icon: Hash },
  ]},
  { label: "Other Elements", fields: [
    { type: "image", label: "Image", icon: Image },
    { type: "fileUpload", label: "File Upload", icon: UploadCloud },
    { type: "monetary", label: "Monetary", icon: DollarSign },
    { type: "number", label: "Number", icon: Hash },
    { type: "datePicker", label: "Date Picker", icon: Calendar },
    { type: "signature", label: "Signature", icon: PenLine },
  ]},
];

const ALL_FIELDS = FIELD_GROUPS.flatMap(g => g.fields);

function makeField(type: FieldType): FormField {
  const base: FormField = { id: uid(), type, label: ALL_FIELDS.find(f => f.type === type)?.label ?? type, required: false, width: "full" };
  if (["singleDropdown", "multiDropdown", "checkbox", "radio"].includes(type))
    base.options = ["Option 1", "Option 2", "Option 3"];
  if (type === "multiLine") base.rows = 4;
  if (type === "rating") base.maxRating = 5;
  if (type === "termsConditions") base.helpText = "I agree to the Terms & Conditions";
  if (type === "textCustom") base.htmlContent = "Add your custom text here.";
  if (type === "html") base.htmlContent = "<p>Enter your HTML content here</p>";
  return base;
}

// ─── Field Preview Renderer ───────────────────────────────────────────────────
function FieldPreview({ field, style }: { field: FormField; style: FormStyle }) {
  const inp = {
    backgroundColor: style.inputBgColor,
    borderColor: style.inputBorderColor,
    borderRadius: style.inputBorderRadius,
    color: style.textColor,
    fontFamily: style.fontFamily,
    fontSize: 14,
  };
  const inpCls = "w-full border px-3 py-2 text-sm outline-none";

  switch (field.type) {
    case "fullName":
      return (
        <div className="grid grid-cols-2 gap-2">
          <input className={inpCls} style={inp} placeholder="First Name" readOnly />
          <input className={inpCls} style={inp} placeholder="Last Name" readOnly />
        </div>
      );
    case "multiLine": case "textBoxList":
      return <textarea className={inpCls} style={{ ...inp, resize: "none" }} rows={field.rows ?? 4} placeholder={field.placeholder || "Enter text..."} readOnly />;
    case "singleDropdown": case "multiDropdown":
      return (
        <select className={inpCls} style={inp} disabled>
          <option>Select an option</option>
          {field.options?.map(o => <option key={o}>{o}</option>)}
        </select>
      );
    case "checkbox":
      return (
        <div className="space-y-1.5">
          {(field.options ?? ["Option 1", "Option 2"]).map(o => (
            <label key={o} className="flex items-center gap-2 text-sm cursor-default" style={{ color: style.textColor, fontFamily: style.fontFamily }}>
              <input type="checkbox" readOnly className="rounded" /> {o}
            </label>
          ))}
        </div>
      );
    case "radio":
      return (
        <div className="space-y-1.5">
          {(field.options ?? ["Option 1", "Option 2"]).map(o => (
            <label key={o} className="flex items-center gap-2 text-sm cursor-default" style={{ color: style.textColor, fontFamily: style.fontFamily }}>
              <input type="radio" readOnly /> {o}
            </label>
          ))}
        </div>
      );
    case "rating":
      return (
        <div className="flex gap-1">
          {Array.from({ length: field.maxRating ?? 5 }).map((_, i) => (
            <Star key={i} className="w-6 h-6 text-yellow-400 fill-yellow-400" />
          ))}
        </div>
      );
    case "textCustom":
      return <p className="text-sm" style={{ color: style.textColor, fontFamily: style.fontFamily }}>{field.htmlContent || "Custom text here."}</p>;
    case "html":
      return <div className="text-xs font-mono text-gray-500 bg-gray-50 border rounded p-2 min-h-[40px]" dangerouslySetInnerHTML={{ __html: field.htmlContent || "<p>HTML Content</p>" }} />;
    case "captcha":
      return (
        <div className="border rounded-lg p-3 bg-gray-50 flex items-center gap-3" style={{ borderColor: style.inputBorderColor }}>
          <input type="checkbox" readOnly className="w-4 h-4" />
          <span className="text-sm text-gray-600 flex-1">I'm not a robot</span>
          <div className="w-14 h-14 bg-gray-200 rounded flex flex-col items-center justify-center">
            <Shield className="w-5 h-5 text-gray-400" />
            <span className="text-[9px] text-gray-400 mt-0.5">reCAPTCHA</span>
          </div>
        </div>
      );
    case "termsConditions":
      return (
        <label className="flex items-start gap-2 text-sm cursor-default">
          <input type="checkbox" readOnly className="mt-0.5 rounded" />
          <span style={{ color: style.textColor, fontFamily: style.fontFamily }}>{field.helpText || "I agree to the Terms & Conditions"}</span>
        </label>
      );
    case "fileUpload":
      return (
        <div className="border-2 border-dashed rounded-lg p-6 text-center" style={{ borderColor: style.inputBorderColor, borderRadius: style.inputBorderRadius, backgroundColor: style.inputBgColor }}>
          <UploadCloud className="w-6 h-6 mx-auto mb-1 text-gray-400" />
          <p className="text-xs text-gray-500">Click or drag to upload</p>
        </div>
      );
    case "signature":
      return (
        <div className="border rounded-lg h-20 flex items-end justify-end p-2 bg-white" style={{ borderColor: style.inputBorderColor, borderRadius: style.inputBorderRadius }}>
          <span className="text-xs text-gray-400">Sign here</span>
        </div>
      );
    case "image":
      return (
        <div className="border-2 border-dashed rounded-lg h-20 flex items-center justify-center bg-gray-50" style={{ borderColor: style.inputBorderColor }}>
          <Image className="w-7 h-7 text-gray-300" />
        </div>
      );
    case "score":
      return (
        <div className="flex gap-1">
          {[1,2,3,4,5,6,7,8,9,10].map(i => (
            <button key={i} className="w-8 h-8 rounded border text-xs font-medium hover:bg-blue-50 hover:border-blue-400 transition-colors" style={{ borderColor: style.inputBorderColor }}>{i}</button>
          ))}
        </div>
      );
    case "source":
      return <input className={inpCls} style={inp} placeholder="How did you hear about us?" readOnly />;
    case "datePicker": case "dob":
      return <input type="date" className={inpCls} style={inp} readOnly />;
    case "number": case "monetary":
      return <input type="number" className={inpCls} style={inp} placeholder={field.type === "monetary" ? "$0.00" : "0"} readOnly />;
    default:
      return <input className={inpCls} style={inp} placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}...`} readOnly />;
  }
}

// ─── Sortable Field Card ──────────────────────────────────────────────────────
function SortableFieldCard({ field, isSelected, style, onSelect, onDelete, onDuplicate, onMove, isFirst, isLast }: {
  field: FormField; isSelected: boolean; style: FormStyle;
  onSelect: () => void; onDelete: () => void; onDuplicate: () => void;
  onMove: (dir: -1 | 1) => void; isFirst: boolean; isLast: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: field.id });
  const st = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 };

  return (
    <div ref={setNodeRef} style={st}
      className={cn("relative group/field", field.width === "half" ? "w-[calc(50%-4px)]" : "w-full")}>
      <div onClick={onSelect}
        className={cn(
          "rounded-lg border transition-all cursor-pointer p-3",
          isSelected ? "border-blue-500 ring-2 ring-blue-100 bg-white" : "border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm"
        )}>
        {/* Selected label */}
        {isSelected && (
          <div className="absolute -top-2 left-3 bg-blue-500 text-white text-[9px] px-1.5 py-0.5 rounded font-medium z-10">{field.type}</div>
        )}

        {/* Field content */}
        <div className="space-y-1.5 pointer-events-none select-none">
          <div className="flex items-center gap-1">
            <label className="text-sm font-medium" style={{ color: style.labelColor, fontSize: style.labelSize, fontFamily: style.fontFamily }}>
              {field.label}
              {field.required && <span className="text-red-500 ml-0.5">*</span>}
            </label>
            {field.hidden && <Badge variant="secondary" className="text-[9px] h-4 px-1">Hidden</Badge>}
          </div>
          <FieldPreview field={field} style={style} />
        </div>

        {/* Hover toolbar */}
        <div className="absolute top-2 right-2 hidden group-hover/field:flex gap-0.5 bg-white border rounded-lg shadow-sm overflow-hidden z-20">
          <button type="button" onClick={e => { e.stopPropagation(); onMove(-1); }} disabled={isFirst}
            className="p-1 hover:bg-gray-100 disabled:opacity-30" title="Move up">
            <ChevronUp className="w-3 h-3" />
          </button>
          <button type="button" onClick={e => { e.stopPropagation(); onMove(1); }} disabled={isLast}
            className="p-1 hover:bg-gray-100 disabled:opacity-30" title="Move down">
            <ChevronDown className="w-3 h-3" />
          </button>
          <Separator orientation="vertical" className="h-4 my-auto" />
          <button type="button" onClick={e => { e.stopPropagation(); onSelect(); }}
            className="p-1 hover:bg-blue-50 hover:text-blue-600" title="Edit settings"><Settings2 className="w-3 h-3" /></button>
          <button type="button" onClick={e => { e.stopPropagation(); onDuplicate(); }}
            className="p-1 hover:bg-gray-100" title="Duplicate"><Copy className="w-3 h-3" /></button>
          <button type="button" onClick={e => { e.stopPropagation(); onDelete(); }}
            className="p-1 hover:bg-red-50 hover:text-red-500" title="Delete"><Trash2 className="w-3 h-3" /></button>
        </div>

        {/* Drag handle */}
        <div {...listeners} {...attributes}
          className="absolute top-1/2 -translate-y-1/2 -left-5 p-1 cursor-grab opacity-0 group-hover/field:opacity-100 hover:bg-gray-100 rounded transition-opacity"
          onClick={e => e.stopPropagation()}>
          <GripVertical className="w-3.5 h-3.5 text-gray-400" />
        </div>
      </div>
    </div>
  );
}

// ─── Field Properties Panel ───────────────────────────────────────────────────
function FieldProps({ field, onChange, onDelete, onDuplicate }: {
  field: FormField;
  onChange: (updates: Partial<FormField>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}) {
  const hasOptions = ["singleDropdown", "multiDropdown", "checkbox", "radio"].includes(field.type);
  const hasPlaceholder = !["checkbox", "radio", "rating", "captcha", "termsConditions", "html", "textCustom", "image", "signature", "fileUpload", "score"].includes(field.type);
  const hasRows = ["multiLine", "textBoxList"].includes(field.type);
  const hasHtml = ["html", "textCustom"].includes(field.type);
  const hasHelpText = field.type === "termsConditions";
  const hasMaxRating = field.type === "rating";
  const isRequired = !["html", "textCustom", "image", "captcha"].includes(field.type);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm capitalize">{field.label}</h3>
        <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={onDuplicate}>
          <Copy className="w-3 h-3" />
        </Button>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Field Label</Label>
        <Input value={field.label} onChange={e => onChange({ label: e.target.value })} className="h-8 text-sm" />
      </div>

      {hasPlaceholder && (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Placeholder</Label>
          <Input value={field.placeholder ?? ""} onChange={e => onChange({ placeholder: e.target.value || undefined })} placeholder="Placeholder text..." className="h-8 text-sm" />
        </div>
      )}

      {hasHelpText && (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Terms Text</Label>
          <Textarea value={field.helpText ?? ""} onChange={e => onChange({ helpText: e.target.value })} rows={3} className="text-sm resize-none" />
        </div>
      )}

      {hasHtml && (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">{field.type === "html" ? "HTML Content" : "Custom Text"}</Label>
          <Textarea value={field.htmlContent ?? ""} onChange={e => onChange({ htmlContent: e.target.value })} rows={5} className="text-xs font-mono resize-none" />
        </div>
      )}

      {hasRows && (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Rows</Label>
          <Input type="number" value={field.rows ?? 4} onChange={e => onChange({ rows: parseInt(e.target.value) || 4 })} className="h-8 text-sm" min={2} max={20} />
        </div>
      )}

      {hasMaxRating && (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Number of Stars</Label>
          <Input type="number" value={field.maxRating ?? 5} onChange={e => onChange({ maxRating: parseInt(e.target.value) || 5 })} className="h-8 text-sm" min={3} max={10} />
        </div>
      )}

      {hasOptions && (
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Options</Label>
          <div className="space-y-1.5">
            {(field.options ?? []).map((opt, i) => (
              <div key={i} className="flex gap-1 items-center">
                <Input value={opt} onChange={e => {
                  const opts = [...(field.options ?? [])];
                  opts[i] = e.target.value;
                  onChange({ options: opts });
                }} className="h-7 text-xs flex-1" />
                <button onClick={() => {
                  const opts = (field.options ?? []).filter((_, j) => j !== i);
                  onChange({ options: opts });
                }} className="p-1 hover:text-red-500 text-gray-400 transition-colors shrink-0">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <Button size="sm" variant="outline" className="w-full h-7 text-xs gap-1" onClick={() => onChange({ options: [...(field.options ?? []), `Option ${(field.options?.length ?? 0) + 1}`] })}>
              <Plus className="w-3 h-3" /> Add Option
            </Button>
          </div>
        </div>
      )}

      <Separator />

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-xs text-muted-foreground">Width</Label>
          <div className="flex bg-gray-100 rounded-md p-0.5 gap-0.5">
            <button onClick={() => onChange({ width: "full" })}
              className={cn("px-2 py-1 rounded text-[10px] font-medium transition-all", field.width === "full" ? "bg-white shadow-sm text-gray-800" : "text-gray-500")}>
              Full
            </button>
            <button onClick={() => onChange({ width: "half" })}
              className={cn("px-2 py-1 rounded text-[10px] font-medium transition-all", field.width === "half" ? "bg-white shadow-sm text-gray-800" : "text-gray-500")}>
              Half
            </button>
          </div>
        </div>

        {isRequired && (
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">Required</Label>
            <button onClick={() => onChange({ required: !field.required })}
              className={cn("relative inline-flex h-5 w-9 items-center rounded-full transition-colors", field.required ? "bg-blue-600" : "bg-gray-200")}>
              <span className={cn("inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform", field.required ? "translate-x-4" : "translate-x-0.5")} />
            </button>
          </div>
        )}

        <div className="flex items-center justify-between">
          <Label className="text-xs text-muted-foreground">Hidden Field</Label>
          <button onClick={() => onChange({ hidden: !field.hidden })}
            className={cn("relative inline-flex h-5 w-9 items-center rounded-full transition-colors", field.hidden ? "bg-blue-600" : "bg-gray-200")}>
            <span className={cn("inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform", field.hidden ? "translate-x-4" : "translate-x-0.5")} />
          </button>
        </div>
      </div>

      <Separator />
      <Button size="sm" variant="destructive" className="w-full h-8 gap-1.5 text-xs" onClick={onDelete}>
        <Trash2 className="w-3.5 h-3.5" /> Remove Field
      </Button>
    </div>
  );
}

// ─── Style Panel ──────────────────────────────────────────────────────────────
function StylePanel({ style, onChange }: { style: FormStyle; onChange: (u: Partial<FormStyle>) => void }) {
  const ColorRow = ({ label, value, field }: { label: string; value: string; field: keyof FormStyle }) => (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="flex gap-1.5 items-center">
        <input type="color" value={value as string} onChange={e => onChange({ [field]: e.target.value } as any)} className="h-8 w-9 rounded border cursor-pointer p-0.5 shrink-0" />
        <Input value={value as string} onChange={e => onChange({ [field]: e.target.value } as any)} className="h-8 font-mono text-xs flex-1" />
      </div>
    </div>
  );

  return (
    <div className="p-3 space-y-4">
      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Form Colors</p>
      <ColorRow label="Background" value={style.bgColor} field="bgColor" />
      <ColorRow label="Label Color" value={style.labelColor} field="labelColor" />
      <ColorRow label="Text Color" value={style.textColor} field="textColor" />

      <Separator />
      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Input Fields</p>
      <ColorRow label="Input Background" value={style.inputBgColor} field="inputBgColor" />
      <ColorRow label="Input Border" value={style.inputBorderColor} field="inputBorderColor" />
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Border Radius</Label>
        <Input type="number" value={style.inputBorderRadius} onChange={e => onChange({ inputBorderRadius: parseInt(e.target.value) || 0 })} className="h-8 text-xs" />
      </div>

      <Separator />
      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Submit Button</p>
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Button Text</Label>
        <Input value={style.buttonText} onChange={e => onChange({ buttonText: e.target.value })} className="h-8 text-sm" />
      </div>
      <ColorRow label="Button Background" value={style.buttonBgColor} field="buttonBgColor" />
      <ColorRow label="Button Text Color" value={style.buttonTextColor} field="buttonTextColor" />
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Button Radius</Label>
        <Input type="number" value={style.buttonBorderRadius} onChange={e => onChange({ buttonBorderRadius: parseInt(e.target.value) || 0 })} className="h-8 text-xs" />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Button Alignment</Label>
        <div className="flex gap-1">
          {(["left","center","right","full"] as const).map(a => (
            <button key={a} onClick={() => onChange({ buttonAlign: a })}
              className={cn("flex-1 py-1 rounded border text-[10px] font-medium capitalize transition-all", style.buttonAlign === a ? "border-blue-500 bg-blue-50 text-blue-700" : "border-border text-muted-foreground hover:border-gray-300")}>
              {a === "full" ? "Full" : a.slice(0,1).toUpperCase() + a.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <Separator />
      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Layout</p>
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Font Family</Label>
        <Select value={style.fontFamily} onValueChange={v => onChange({ fontFamily: v })}>
          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            {["Arial, sans-serif","Georgia, serif","Helvetica Neue, sans-serif","Tahoma, sans-serif","Verdana, sans-serif"].map(f => (
              <SelectItem key={f} value={f}>{f.split(",")[0]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Padding (px)</Label>
        <Input type="number" value={style.padding} onChange={e => onChange({ padding: parseInt(e.target.value) || 0 })} className="h-8 text-xs" />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Label Size (px)</Label>
        <Input type="number" value={style.labelSize} onChange={e => onChange({ labelSize: parseInt(e.target.value) || 14 })} className="h-8 text-xs" />
      </div>
      <div className="flex items-center justify-between">
        <Label className="text-xs text-muted-foreground">Full Width</Label>
        <button onClick={() => onChange({ fullWidth: !style.fullWidth })}
          className={cn("relative inline-flex h-5 w-9 items-center rounded-full transition-colors", style.fullWidth ? "bg-blue-600" : "bg-gray-200")}>
          <span className={cn("inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform", style.fullWidth ? "translate-x-4" : "translate-x-0.5")} />
        </button>
      </div>
    </div>
  );
}

// ─── Settings Panel ───────────────────────────────────────────────────────────
function SettingsPanel({ settings, onChange }: { settings: FormSettings; onChange: (u: Partial<FormSettings>) => void }) {
  return (
    <div className="p-3 space-y-4">
      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Form Actions</p>
      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">On Submission</Label>
        <div className="grid grid-cols-2 gap-1.5">
          <button onClick={() => onChange({ onSubmit: "message" })}
            className={cn("py-2 px-2 rounded-lg border text-xs font-medium transition-all", settings.onSubmit === "message" ? "border-blue-500 bg-blue-50 text-blue-700" : "border-border text-muted-foreground hover:border-gray-300")}>
            Show Message
          </button>
          <button onClick={() => onChange({ onSubmit: "redirect" })}
            className={cn("py-2 px-2 rounded-lg border text-xs font-medium transition-all", settings.onSubmit === "redirect" ? "border-blue-500 bg-blue-50 text-blue-700" : "border-border text-muted-foreground hover:border-gray-300")}>
            Redirect
          </button>
        </div>
      </div>

      {settings.onSubmit === "message" ? (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Thank You Message</Label>
          <Textarea value={settings.successMessage} onChange={e => onChange({ successMessage: e.target.value })} rows={3} className="text-xs resize-none" />
        </div>
      ) : (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Redirect URL</Label>
          <Input value={settings.redirectUrl} onChange={e => onChange({ redirectUrl: e.target.value })} placeholder="https://example.com/thank-you" className="h-8 text-xs" />
        </div>
      )}

      <Separator />
      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Notifications</p>

      <div className="flex items-center justify-between">
        <div>
          <Label className="text-xs font-medium">Email Notification</Label>
          <p className="text-[10px] text-muted-foreground">Notify on new submission</p>
        </div>
        <button onClick={() => onChange({ notificationEnabled: !settings.notificationEnabled })}
          className={cn("relative inline-flex h-5 w-9 items-center rounded-full transition-colors", settings.notificationEnabled ? "bg-blue-600" : "bg-gray-200")}>
          <span className={cn("inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform", settings.notificationEnabled ? "translate-x-4" : "translate-x-0.5")} />
        </button>
      </div>

      {settings.notificationEnabled && (
        <>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Notify Email(s)</Label>
            <Input value={settings.notificationEmail} onChange={e => onChange({ notificationEmail: e.target.value })} placeholder="admin@example.com" className="h-8 text-xs" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Email Subject</Label>
            <Input value={settings.notificationSubject} onChange={e => onChange({ notificationSubject: e.target.value })} className="h-8 text-xs" />
          </div>
        </>
      )}

      <Separator />
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-xs font-medium">Notify Lead</Label>
          <p className="text-[10px] text-muted-foreground">Send confirmation to submitter</p>
        </div>
        <button onClick={() => onChange({ notifyLead: !settings.notifyLead })}
          className={cn("relative inline-flex h-5 w-9 items-center rounded-full transition-colors", settings.notifyLead ? "bg-blue-600" : "bg-gray-200")}>
          <span className={cn("inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform", settings.notifyLead ? "translate-x-4" : "translate-x-0.5")} />
        </button>
      </div>

      <Separator />
      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Workflow</p>
      <div className="flex items-center gap-2 rounded-lg border border-dashed p-3 bg-gray-50">
        <Settings2 className="w-4 h-4 text-gray-400 shrink-0" />
        <div>
          <p className="text-xs font-medium text-gray-600">Trigger Automation</p>
          <p className="text-[10px] text-muted-foreground">Connect to Flows — coming soon</p>
        </div>
        <Badge variant="secondary" className="ml-auto text-[9px] h-5">Soon</Badge>
      </div>
    </div>
  );
}

// ─── Embed Modal ──────────────────────────────────────────────────────────────
function EmbedModal({ open, onClose, formId, formName }: { open: boolean; onClose: () => void; formId: number; formName: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = (text: string, key: string) => {
    navigator.clipboard.writeText(text).then(() => { setCopied(key); setTimeout(() => setCopied(null), 2000); });
  };

  const base = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
  const origin = window.location.origin;
  const directUrl = `${origin}${base}/forms/${formId}`;
  const iframeCode = `<iframe\n  src="${directUrl}"\n  width="100%"\n  height="600"\n  frameborder="0"\n  title="${formName}"\n></iframe>`;
  const scriptCode = `<div id="agentiq-form-${formId}"></div>\n<script src="${origin}${base}/embed.js" data-form="${formId}"></script>`;

  return (
    <Sheet open={open} onOpenChange={v => !v && onClose()}>
      <SheetContent className="w-[540px] sm:max-w-none flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <SheetTitle className="flex items-center gap-2">
            <Code2 className="w-4 h-4" /> Embed Form
          </SheetTitle>
        </SheetHeader>
        <div className="space-y-4 pt-1">
          <Tabs defaultValue="iframe">
            <TabsList className="w-full h-8">
              <TabsTrigger value="iframe" className="flex-1 text-xs">iFrame</TabsTrigger>
              <TabsTrigger value="script" className="flex-1 text-xs">Script</TabsTrigger>
              <TabsTrigger value="link" className="flex-1 text-xs">Direct Link</TabsTrigger>
            </TabsList>
            {[
              { key: "iframe", code: iframeCode, label: "Paste this into your page HTML" },
              { key: "script", code: scriptCode, label: "Add this script to your website" },
              { key: "link", code: directUrl, label: "Share this URL directly" },
            ].map(tab => (
              <TabsContent key={tab.key} value={tab.key}>
                <p className="text-xs text-muted-foreground mb-2">{tab.label}</p>
                <div className="relative bg-gray-950 rounded-lg p-3">
                  <pre className="text-[11px] text-green-400 font-mono whitespace-pre-wrap break-all leading-relaxed">{tab.code}</pre>
                  <Button size="sm" variant="secondary" className="absolute top-2 right-2 h-6 text-[10px] gap-1" onClick={() => copy(tab.code, tab.key)}>
                    {copied === tab.key ? <><Check className="w-2.5 h-2.5" /> Copied!</> : <><Copy className="w-2.5 h-2.5" /> Copy</>}
                  </Button>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── Custom Fields Sidebar Tab ────────────────────────────────────────────────
const CUSTOM_FOLDERS = [
  { name: "Contact Info", fields: ["Lead Source", "Industry", "Company Size"] },
  { name: "Service Details", fields: ["Service Interest", "Budget", "Timeline"] },
  { name: "Preferences", fields: ["Preferred Contact", "Newsletter Opt-in"] },
];

function CustomFieldsPanel({ onAdd }: { onAdd: (type: FieldType, label: string) => void }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  return (
    <div className="p-2 space-y-1">
      <p className="text-[10px] text-muted-foreground px-1 mb-2">Drag or click to add custom fields</p>
      {CUSTOM_FOLDERS.map(folder => (
        <div key={folder.name}>
          <button onClick={() => setExpanded(e => e === folder.name ? null : folder.name)}
            className="w-full flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-gray-50 transition-colors text-left">
            {expanded === folder.name ? <FolderOpen className="w-4 h-4 text-blue-500 shrink-0" /> : <Folder className="w-4 h-4 text-gray-400 shrink-0" />}
            <span className="text-xs font-medium flex-1 truncate">{folder.name}</span>
            <span className="text-[10px] text-muted-foreground">{folder.fields.length}</span>
          </button>
          {expanded === folder.name && (
            <div className="ml-4 space-y-0.5">
              {folder.fields.map(f => (
                <button key={f} onClick={() => onAdd("singleLine", f)}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-blue-50 hover:text-blue-700 transition-colors text-left group">
                  <Type className="w-3 h-3 text-gray-400 group-hover:text-blue-500 shrink-0" />
                  <span className="text-xs truncate">{f}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Main Form Builder ────────────────────────────────────────────────────────
export function FormBuilder({ accountId, formId }: { accountId: number; formId: number }) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formName, setFormName] = useState("Untitled Form");
  const [editingName, setEditingName] = useState(false);
  const [fields, setFields] = useState<FormField[]>([]);
  const [style, setStyle] = useState<FormStyle>(DEFAULT_STYLE);
  const [settings, setSettings] = useState<FormSettings>(DEFAULT_SETTINGS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sidebarTab, setSidebarTab] = useState<"fields" | "style" | "settings">("fields");
  const [fieldsSubTab, setFieldsSubTab] = useState<"elements" | "custom">("elements");
  const [previewMode, setPreviewMode] = useState(false);
  const [embedOpen, setEmbedOpen] = useState(false);

  // History
  const historyRef = useRef<{ fields: FormField[]; style: FormStyle; settings: FormSettings }[]>([]);
  const historyIdxRef = useRef(-1);

  const pushHistory = useCallback((f: FormField[], s: FormStyle, st: FormSettings) => {
    const h = historyRef.current.slice(0, historyIdxRef.current + 1);
    h.push(deepClone({ fields: f, style: s, settings: st }));
    if (h.length > 30) h.shift();
    historyRef.current = h;
    historyIdxRef.current = h.length - 1;
  }, []);

  const undo = useCallback(() => {
    if (historyIdxRef.current <= 0) return;
    historyIdxRef.current--;
    const snap = deepClone(historyRef.current[historyIdxRef.current]);
    setFields(snap.fields); setStyle(snap.style); setSettings(snap.settings);
    setSelectedId(null);
  }, []);

  const redo = useCallback(() => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    historyIdxRef.current++;
    const snap = deepClone(historyRef.current[historyIdxRef.current]);
    setFields(snap.fields); setStyle(snap.style); setSettings(snap.settings);
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    apiFetch<FormRow>(`/accounts/${accountId}/forms/${formId}`)
      .then(f => {
        setFormName(f.name);
        const flds = (f.fields ?? []);
        setFields(flds);
        setStyle({ ...DEFAULT_STYLE, ...f.style });
        setSettings({ ...DEFAULT_SETTINGS, ...f.settings });
        historyRef.current = [deepClone({ fields: flds, style: { ...DEFAULT_STYLE, ...f.style }, settings: { ...DEFAULT_SETTINGS, ...f.settings } })];
        historyIdxRef.current = 0;
      })
      .catch(() => toast({ title: "Failed to load form", variant: "destructive" }))
      .finally(() => setLoading(false));
  }, [accountId, formId]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      await apiFetch(`/accounts/${accountId}/forms/${formId}`, {
        method: "PUT",
        body: JSON.stringify({ name: formName, fields, style, settings }),
      });
      toast({ title: "Form saved!" });
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally { setSaving(false); }
  }, [accountId, formId, formName, fields, style, settings]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); handleSave(); }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === "z") { e.preventDefault(); undo(); }
      if ((e.ctrlKey || e.metaKey) && (e.shiftKey && e.key === "z" || e.key === "y")) { e.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [handleSave, undo, redo]);

  // Mutators
  const addField = useCallback((type: FieldType, customLabel?: string) => {
    const f = makeField(type);
    if (customLabel) f.label = customLabel;
    pushHistory(fields, style, settings);
    const selIdx = fields.findIndex(f => f.id === selectedId);
    if (selIdx >= 0) {
      const newFields = [...fields];
      newFields.splice(selIdx + 1, 0, f);
      setFields(newFields);
    } else {
      setFields(prev => [...prev, f]);
    }
    setSelectedId(f.id);
  }, [fields, style, settings, selectedId, pushHistory]);

  const updateField = useCallback((id: string, updates: Partial<FormField>) => {
    setFields(prev => prev.map(f => f.id === id ? { ...f, ...updates } as FormField : f));
  }, []);

  const commitUpdate = useCallback((id: string, updates: Partial<FormField>) => {
    pushHistory(fields, style, settings);
    setFields(prev => prev.map(f => f.id === id ? { ...f, ...updates } as FormField : f));
  }, [fields, style, settings, pushHistory]);

  const deleteField = useCallback((id: string) => {
    pushHistory(fields, style, settings);
    setFields(prev => prev.filter(f => f.id !== id));
    setSelectedId(null);
  }, [fields, style, settings, pushHistory]);

  const duplicateField = useCallback((id: string) => {
    pushHistory(fields, style, settings);
    setFields(prev => {
      const idx = prev.findIndex(f => f.id === id);
      if (idx < 0) return prev;
      const clone = { ...deepClone(prev[idx]), id: uid() };
      const arr = [...prev];
      arr.splice(idx + 1, 0, clone);
      return arr;
    });
  }, [fields, style, settings, pushHistory]);

  const moveField = useCallback((id: string, dir: -1 | 1) => {
    pushHistory(fields, style, settings);
    setFields(prev => {
      const idx = prev.findIndex(f => f.id === id);
      const newIdx = idx + dir;
      if (idx < 0 || newIdx < 0 || newIdx >= prev.length) return prev;
      const arr = [...prev];
      [arr[idx], arr[newIdx]] = [arr[newIdx], arr[idx]];
      return arr;
    });
  }, [fields, style, settings, pushHistory]);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    pushHistory(fields, style, settings);
    setFields(prev => {
      const oldIdx = prev.findIndex(f => f.id === active.id);
      const newIdx = prev.findIndex(f => f.id === over.id);
      return arrayMove(prev, oldIdx, newIdx);
    });
  }, [fields, style, settings, pushHistory]);

  const updateStyle = useCallback((updates: Partial<FormStyle>) => {
    setStyle(prev => ({ ...prev, ...updates }));
  }, []);

  const updateSettings = useCallback((updates: Partial<FormSettings>) => {
    setSettings(prev => ({ ...prev, ...updates }));
  }, []);

  const selectedField = fields.find(f => f.id === selectedId) ?? null;

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 bg-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-slate-100" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      {/* ── TOP BAR ─────────────────────────────────────────────────────── */}
      <div className="bg-white border-b flex items-center gap-2 px-3 h-12 shrink-0 shadow-sm z-10">
        <Button variant="ghost" size="sm" onClick={() => setLocation(`/accounts/${accountId}/sites`)} className="gap-1.5 h-8 text-xs shrink-0">
          <ArrowLeft className="w-3.5 h-3.5" /> Back
        </Button>
        <Separator orientation="vertical" className="h-5" />

        {editingName ? (
          <Input value={formName} onChange={e => setFormName(e.target.value)}
            onBlur={() => setEditingName(false)} onKeyDown={e => e.key === "Enter" && setEditingName(false)}
            autoFocus className="h-8 text-sm font-medium w-52" />
        ) : (
          <button onClick={() => setEditingName(true)} className="font-semibold text-sm hover:bg-gray-100 px-2 py-1 rounded truncate max-w-[180px]" title="Click to rename">
            {formName}
          </button>
        )}
        <Badge variant="secondary" className="text-[10px] h-5 shrink-0">Draft</Badge>

        <Separator orientation="vertical" className="h-5" />
        <div className="flex gap-0.5">
          <button onClick={undo} disabled={historyIdxRef.current <= 0} title="Undo"
            className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30 transition-colors">
            <Undo2 className="w-4 h-4 text-gray-600" />
          </button>
          <button onClick={redo} disabled={historyIdxRef.current >= historyRef.current.length - 1} title="Redo"
            className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30 transition-colors">
            <Redo2 className="w-4 h-4 text-gray-600" />
          </button>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button onClick={() => setPreviewMode(p => !p)} title={previewMode ? "Back to editor" : "Preview in editor"}
            className={cn("p-1.5 rounded transition-colors", previewMode ? "bg-blue-100 text-blue-600" : "hover:bg-gray-100 text-gray-600")}>
            <Eye className="w-4 h-4" />
          </button>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs"
            onClick={() => window.open(`/forms/${formId}`, "_blank")}>
            <ExternalLink className="w-3.5 h-3.5" /> Preview
          </Button>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setEmbedOpen(true)}>
            <Code2 className="w-3.5 h-3.5" /> Integrate
          </Button>
          <Button size="sm" onClick={handleSave} disabled={saving} className="h-8 gap-1.5 text-xs">
            <Save className="w-3.5 h-3.5" /> {saving ? "Saving…" : "Save Form"}
          </Button>
        </div>
      </div>

      {/* ── MAIN AREA ───────────────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">
        {/* ── LEFT SIDEBAR ─────────────────────────────────────────────── */}
        {!previewMode && (
          <div className="w-60 bg-white border-r flex flex-col shrink-0 shadow-sm">
            {/* Tab bar */}
            <div className="flex border-b shrink-0">
              {[
                { key: "fields", icon: LayoutList, label: "Fields" },
                { key: "style", icon: Palette, label: "Style" },
                { key: "settings", icon: Settings2, label: "Settings" },
              ].map(t => (
                <button key={t.key} onClick={() => setSidebarTab(t.key as any)}
                  className={cn("flex-1 flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors border-b-2", sidebarTab === t.key ? "border-blue-500 text-blue-600" : "border-transparent text-gray-400 hover:text-gray-600")}>
                  <t.icon className="w-4 h-4" />
                  {t.label}
                </button>
              ))}
            </div>

            {sidebarTab === "fields" && (
              <div className="flex flex-col flex-1 overflow-hidden">
                {/* Sub-tabs */}
                <div className="flex border-b shrink-0 px-2 pt-1">
                  <button onClick={() => setFieldsSubTab("elements")}
                    className={cn("px-3 py-1.5 text-xs font-medium rounded-t transition-colors", fieldsSubTab === "elements" ? "text-blue-600 border-b-2 border-blue-500" : "text-gray-500 hover:text-gray-700")}>
                    Elements
                  </button>
                  <button onClick={() => setFieldsSubTab("custom")}
                    className={cn("px-3 py-1.5 text-xs font-medium rounded-t transition-colors", fieldsSubTab === "custom" ? "text-blue-600 border-b-2 border-blue-500" : "text-gray-500 hover:text-gray-700")}>
                    Custom Fields
                  </button>
                </div>

                {fieldsSubTab === "elements" ? (
                  <div className="flex-1 overflow-y-auto p-2 space-y-3">
                    {FIELD_GROUPS.map(group => (
                      <div key={group.label}>
                        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-1 mb-1.5">{group.label}</p>
                        <div className="space-y-0.5">
                          {group.fields.map(field => (
                            <button key={field.type} onClick={() => addField(field.type)}
                              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 hover:text-blue-700 transition-colors text-left group">
                              <field.icon className="w-3.5 h-3.5 shrink-0 text-gray-400 group-hover:text-blue-500" />
                              <span className="text-xs font-medium flex-1 truncate">{field.label}</span>
                              {field.badge && <Badge variant="secondary" className="text-[9px] h-4 px-1 shrink-0">{field.badge}</Badge>}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto">
                    <CustomFieldsPanel onAdd={addField} />
                  </div>
                )}
              </div>
            )}

            {sidebarTab === "style" && <div className="flex-1 overflow-y-auto"><StylePanel style={style} onChange={updateStyle} /></div>}
            {sidebarTab === "settings" && <div className="flex-1 overflow-y-auto"><SettingsPanel settings={settings} onChange={updateSettings} /></div>}
          </div>
        )}

        {/* ── CANVAS ─────────────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto py-8 px-8 flex justify-center">
          <div style={{ width: style.fullWidth ? "100%" : 680, maxWidth: "100%" }}>
            <div
              onClick={() => setSelectedId(null)}
              className="rounded-xl shadow-md overflow-hidden"
              style={{ backgroundColor: style.bgColor, padding: style.padding, fontFamily: style.fontFamily }}>

              {fields.length === 0 && !previewMode && (
                <div className="flex flex-col items-center justify-center py-16 text-center gap-4 border-2 border-dashed border-gray-200 rounded-xl">
                  <LayoutList className="w-10 h-10 text-gray-200" />
                  <div>
                    <p className="font-semibold text-gray-500">Add fields from the left panel</p>
                    <p className="text-sm text-gray-400 mt-1">Click any field type to add it to your form</p>
                  </div>
                </div>
              )}

              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={fields.map(f => f.id)} strategy={verticalListSortingStrategy}>
                  <div className="flex flex-wrap gap-2">
                    {fields.map((field, idx) => (
                      <SortableFieldCard
                        key={field.id}
                        field={field}
                        isSelected={!previewMode && field.id === selectedId}
                        style={style}
                        onSelect={() => setSelectedId(field.id)}
                        onDelete={() => deleteField(field.id)}
                        onDuplicate={() => duplicateField(field.id)}
                        onMove={dir => moveField(field.id, dir)}
                        isFirst={idx === 0}
                        isLast={idx === fields.length - 1}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>

              {/* Submit button */}
              {(fields.length > 0 || previewMode) && (
                <div className="mt-4" style={{ textAlign: style.buttonAlign === "full" ? "center" : style.buttonAlign }}>
                  <button
                    type="button"
                    style={{
                      backgroundColor: style.buttonBgColor,
                      color: style.buttonTextColor,
                      borderRadius: style.buttonBorderRadius,
                      padding: "10px 28px",
                      fontWeight: 600,
                      fontSize: 15,
                      width: style.buttonAlign === "full" ? "100%" : "auto",
                      fontFamily: style.fontFamily,
                      border: "none",
                      cursor: "default",
                      boxShadow: "0 1px 3px rgba(0,0,0,0.15)",
                    }}>
                    {style.buttonText}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── RIGHT PANEL ─────────────────────────────────────────────────── */}
        {!previewMode && (
          <div className="w-64 bg-white border-l overflow-y-auto shrink-0 shadow-sm">
            <div className="p-3.5">
              {!selectedField ? (
                <div className="flex flex-col items-center justify-center py-16 text-center gap-3 text-muted-foreground">
                  <MousePointer2 className="w-9 h-9 text-gray-200" />
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Select a field</p>
                    <p className="text-[11px] text-gray-400 mt-1">Click any field in the canvas to edit its properties</p>
                  </div>
                </div>
              ) : (
                <FieldProps
                  field={selectedField}
                  onChange={updates => updateField(selectedField.id, updates)}
                  onDelete={() => deleteField(selectedField.id)}
                  onDuplicate={() => duplicateField(selectedField.id)}
                />
              )}
            </div>
          </div>
        )}
      </div>

      <EmbedModal open={embedOpen} onClose={() => setEmbedOpen(false)} formId={formId} formName={formName} />
    </div>
  );
}
