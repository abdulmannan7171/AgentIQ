import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "wouter";
import {
  ReactFlow, Background, Controls, MiniMap, addEdge,
  useNodesState, useEdgesState, Handle, Position,
  BackgroundVariant, MarkerType, NodeProps, type Node, type Edge,
  type Connection,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Save, Loader2, Search, X, Zap, MessageSquare, Mail,
  Facebook, Instagram, Tag, Globe, Clock, PenLine, UserPlus, Webhook,
  TrendingUp, GitBranch, Plus, Settings, History, Activity, CheckCircle2,
  AlertCircle, Info, ChevronRight, Trash2, Calendar, Play,
  FileText, BarChart2, Clipboard,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────

interface FlowMeta { id: number; name: string; isActive: boolean; }

interface StepConfig extends Record<string, any> {
  _nodeId?: string;
  _posX?: number;
  _posY?: number;
}

interface FlowNodeData {
  stepType: string;   // e.g. "trigger_manual" or "action_sms"
  label: string;      // user-customizable name
  config: StepConfig;
  category: "trigger" | "messaging" | "contact" | "flow";
  onSelect?: (id: string) => void;
  onDelete?: (id: string) => void;
}

// ─── Step definitions ─────────────────────────────────────────────────────────

const ICON_MAP: Record<string, React.ReactNode> = {
  trigger_manual: <Zap className="w-4 h-4" />,
  trigger_contact_created: <UserPlus className="w-4 h-4" />,
  trigger_tag_added: <Tag className="w-4 h-4" />,
  trigger_lead_score_changed: <TrendingUp className="w-4 h-4" />,
  trigger_inbound_webhook: <Webhook className="w-4 h-4" />,
  trigger_form_submitted: <PenLine className="w-4 h-4" />,
  trigger_appointment_booked: <Calendar className="w-4 h-4" />,
  trigger_pipeline_stage: <GitBranch className="w-4 h-4" />,
  action_sms: <MessageSquare className="w-4 h-4" />,
  action_email: <Mail className="w-4 h-4" />,
  action_fb_dm: <Facebook className="w-4 h-4" />,
  action_insta_dm: <Instagram className="w-4 h-4" />,
  action_add_tag: <Tag className="w-4 h-4" />,
  action_remove_tag: <Tag className="w-4 h-4" />,
  action_update_field: <PenLine className="w-4 h-4" />,
  action_create_contact: <UserPlus className="w-4 h-4" />,
  action_webhook: <Globe className="w-4 h-4" />,
  action_wait: <Clock className="w-4 h-4" />,
  action_if_else: <GitBranch className="w-4 h-4" />,
  action_set_event_date: <Calendar className="w-4 h-4" />,
  action_pipeline_stage: <GitBranch className="w-4 h-4" />,
};

const TRIGGERS = [
  { type: "trigger_manual", label: "Manual Trigger", desc: "Triggered when contacts are pushed from the Contacts page." },
  { type: "trigger_contact_created", label: "Contact Created", desc: "Fires when a new contact is added." },
  { type: "trigger_tag_added", label: "Tag Added", desc: "Fires when a tag is applied to a contact." },
  { type: "trigger_lead_score_changed", label: "Lead Score Changed", desc: "Fires when a contact's score changes." },
  { type: "trigger_inbound_webhook", label: "Inbound Webhook", desc: "Fires when an external system POSTs to this flow's URL." },
  { type: "trigger_form_submitted", label: "Form Submitted", desc: "Fires when a contact submits a form." },
  { type: "trigger_appointment_booked", label: "Appointment Booked", desc: "Fires when a contact books an appointment." },
  { type: "trigger_pipeline_stage", label: "Pipeline Stage Changed", desc: "Fires when an opportunity moves to a specific stage." },
];

const ACTIONS = [
  { type: "action_sms", label: "Send SMS", desc: "Send an SMS to the contact via Twilio.", category: "messaging" },
  { type: "action_email", label: "Send Email", desc: "Send an email to the contact via Mailgun.", category: "messaging" },
  { type: "action_fb_dm", label: "Facebook DM", desc: "Send a Facebook Messenger DM.", category: "messaging" },
  { type: "action_insta_dm", label: "Instagram DM", desc: "Send an Instagram DM.", category: "messaging" },
  { type: "action_add_tag", label: "Add Tag", desc: "Add one or more tags to the contact.", category: "contact" },
  { type: "action_remove_tag", label: "Remove Tag", desc: "Remove one or more tags from the contact.", category: "contact" },
  { type: "action_update_field", label: "Update Contact Field", desc: "Update a field on the contact record.", category: "contact" },
  { type: "action_create_contact", label: "Create/Update Contact", desc: "Map webhook payload to a contact.", category: "contact" },
  { type: "action_webhook", label: "Outbound Webhook", desc: "Send contact data or custom JSON to an external URL.", category: "flow" },
  { type: "action_wait", label: "Wait / Delay", desc: "Pause the flow for a duration or until a time.", category: "flow" },
  { type: "action_if_else", label: "If / Else", desc: "Branch the flow based on a condition.", category: "flow" },
  { type: "action_set_event_date", label: "Set Event Start Date", desc: "Define a date/time reference for Wait steps.", category: "flow" },
  { type: "action_pipeline_stage", label: "Pipeline Stage Change", desc: "Move a contact's opportunity to a specific stage.", category: "contact" },
];

const CATEGORY_COLORS: Record<string, { bg: string; border: string; icon: string; badge: string }> = {
  trigger: { bg: "bg-amber-50", border: "border-amber-400", icon: "text-amber-500", badge: "bg-amber-100 text-amber-700" },
  messaging: { bg: "bg-blue-50", border: "border-blue-400", icon: "text-blue-500", badge: "bg-blue-100 text-blue-700" },
  contact: { bg: "bg-violet-50", border: "border-violet-400", icon: "text-violet-500", badge: "bg-violet-100 text-violet-700" },
  flow: { bg: "bg-emerald-50", border: "border-emerald-400", icon: "text-emerald-500", badge: "bg-emerald-100 text-emerald-700" },
};

function getCategoryForType(type: string): "trigger" | "messaging" | "contact" | "flow" {
  if (type.startsWith("trigger_")) return "trigger";
  const a = ACTIONS.find(a => a.type === type);
  return (a?.category as any) ?? "flow";
}

function getDefaultLabel(type: string): string {
  const t = TRIGGERS.find(t => t.type === type);
  if (t) return t.label;
  const a = ACTIONS.find(a => a.type === type);
  return a?.label ?? type;
}

// ─── Condition builder constants ──────────────────────────────────────────────

const CONDITION_FIELDS = [
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "name", label: "Name / Full Name" },
  { value: "tags", label: "Tags" },
  { value: "contact_type", label: "Contact Type" },
  { value: "lead_score", label: "Lead Score" },
  { value: "city", label: "City" },
  { value: "state", label: "State" },
  { value: "country", label: "Country" },
  { value: "company", label: "Company" },
  { value: "source", label: "Source" },
];

const FILTER_FIELDS = [
  { group: "Standard Fields", value: "contact_type", label: "Contact Type" },
  { group: "Standard Fields", value: "email", label: "Email" },
  { group: "Standard Fields", value: "phone", label: "Phone" },
  { group: "Standard Fields", value: "tags", label: "Tag" },
  { group: "Custom Field", value: "message", label: "Message" },
];

const TEXT_OPERATORS = [
  { value: "equals", label: "Is Equal To" },
  { value: "not_equals", label: "Is Not Equal To" },
  { value: "contains", label: "Contains" },
  { value: "not_contains", label: "Does Not Contain" },
  { value: "starts_with", label: "Starts With" },
  { value: "ends_with", label: "Ends With" },
  { value: "is_empty", label: "Is Empty" },
  { value: "is_not_empty", label: "Is Not Empty" },
];

const TAG_OPERATORS = [
  { value: "contains", label: "Contains" },
  { value: "not_contains", label: "Does Not Contain" },
  { value: "is_empty", label: "Is Empty" },
  { value: "is_not_empty", label: "Is Not Empty" },
];

const NUMBER_OPERATORS = [
  { value: "equals", label: "Equals" },
  { value: "not_equals", label: "Does Not Equal" },
  { value: "gt", label: "Greater Than" },
  { value: "lt", label: "Less Than" },
  { value: "gte", label: "Greater Than or Equal To" },
  { value: "lte", label: "Less Than or Equal To" },
];

function getOperatorsForField(field: string) {
  if (field === "tags") return TAG_OPERATORS;
  if (field === "lead_score") return NUMBER_OPERATORS;
  return TEXT_OPERATORS;
}

// ─── Merge Tag Picker ─────────────────────────────────────────────────────────

const MERGE_TAG_GROUPS = [
  {
    name: "Contact",
    items: [
      { label: "Full name", value: "{{contact.name}}" },
      { label: "First name", value: "{{contact.first_name}}" },
      { label: "Last name", value: "{{contact.last_name}}" },
      { label: "Email", value: "{{contact.email}}" },
      { label: "Phone", value: "{{contact.phone}}" },
      { label: "Company name", value: "{{contact.company_name}}" },
      { label: "Full address", value: "{{contact.full_address}}" },
      { label: "Source", value: "{{contact.source}}" },
      { label: "Lead score", value: "{{contact.score}}" },
    ],
  },
  {
    name: "Account",
    items: [
      { label: "Name", value: "{{location.name}}" },
      { label: "Email", value: "{{location.email}}" },
      { label: "Phone", value: "{{location.phone}}" },
      { label: "Website", value: "{{location.website}}" },
      { label: "Full address", value: "{{location.full_address}}" },
    ],
  },
  {
    name: "Right now",
    items: [
      { label: "Day", value: "{{right_now.day}}" },
      { label: "Month name", value: "{{right_now.month_name}}" },
      { label: "Year", value: "{{right_now.year}}" },
      { label: "Date (MM/DD/YYYY)", value: "{{right_now.middle_endian_date}}" },
      { label: "Time (AM/PM)", value: "{{right_now.hour_ampm}}" },
      { label: "Day of week", value: "{{right_now.day_of_week}}" },
    ],
  },
];

function MergeTagPicker({ onInsert, webhookKeys = [] }: {
  onInsert: (v: string) => void;
  webhookKeys?: string[];
}) {
  const [open, setOpen] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const allGroups = [
    ...MERGE_TAG_GROUPS,
    ...(webhookKeys.length > 0 ? [{
      name: "Webhook Data",
      items: webhookKeys.map(k => ({ label: k, value: `{{webhook.${k}}}` })),
    }] : []),
  ];

  const filtered = search.trim()
    ? allGroups.map(g => ({ ...g, items: g.items.filter(i => i.label.toLowerCase().includes(search.toLowerCase()) || i.value.toLowerCase().includes(search.toLowerCase())) })).filter(g => g.items.length > 0)
    : allGroups;

  return (
    <Popover open={open} onOpenChange={o => { setOpen(o); if (!o) { setSearch(""); setExpandedGroup(null); } }}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="Insert merge field"
          className="p-1 rounded text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
        >
          <Tag className="w-3.5 h-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-0 shadow-xl border-gray-200" side="right" align="start">
        <div className="p-2 border-b border-gray-100">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400" />
            <input
              className="w-full h-7 pl-6 pr-2 text-xs bg-gray-50 border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-300"
              placeholder="Search variables..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              autoFocus
            />
          </div>
        </div>
        <div className="max-h-72 overflow-y-auto py-1">
          {filtered.map(group => (
            <div key={group.name}>
              {search.trim() ? (
                group.items.map(item => (
                  <button
                    key={item.value}
                    type="button"
                    className="w-full text-left px-3 py-1.5 text-xs text-gray-700 hover:bg-blue-50 hover:text-blue-700"
                    onClick={() => { onInsert(item.value); setOpen(false); }}
                  >
                    <span className="text-gray-400 mr-1">{group.name} &rsaquo;</span>{item.label}
                  </button>
                ))
              ) : (
                <>
                  <button
                    type="button"
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50"
                    onClick={() => setExpandedGroup(expandedGroup === group.name ? null : group.name)}
                  >
                    <span className={group.name === "Webhook Data" ? "text-indigo-600" : ""}>{group.name}</span>
                    <ChevronRight className={cn("w-3.5 h-3.5 text-gray-400 transition-transform", expandedGroup === group.name && "rotate-90")} />
                  </button>
                  {expandedGroup === group.name && group.items.map(item => (
                    <button
                      key={item.value}
                      type="button"
                      className={cn("w-full text-left pl-5 pr-3 py-1.5 text-xs hover:bg-blue-50 hover:text-blue-700", group.name === "Webhook Data" ? "text-indigo-700 hover:bg-indigo-50" : "text-gray-600")}
                      onClick={() => { onInsert(item.value); setOpen(false); }}
                    >
                      {item.label}
                    </button>
                  ))}
                </>
              )}
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="text-xs text-gray-400 text-center py-4">No variables found.</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function insertAtCursor(
  el: HTMLInputElement | HTMLTextAreaElement | null,
  currentValue: string,
  variable: string,
  setter: (v: string) => void,
) {
  if (!el) { setter(currentValue + variable); return; }
  const start = el.selectionStart ?? currentValue.length;
  const end = el.selectionEnd ?? currentValue.length;
  const newVal = currentValue.slice(0, start) + variable + currentValue.slice(end);
  setter(newVal);
  requestAnimationFrame(() => {
    el.focus();
    el.setSelectionRange(start + variable.length, start + variable.length);
  });
}

interface Condition { field: string; operator: string; value: string; }

function ConditionRow({ condition, fields, onChange, onDelete }: {
  condition: Condition;
  fields: { value: string; label: string; group?: string }[];
  onChange: (c: Condition) => void;
  onDelete: () => void;
}) {
  const isWebhook = (condition.field || "").startsWith("webhook.");
  const operators = isWebhook ? TEXT_OPERATORS : getOperatorsForField(condition.field || "email");
  const showValue = !["is_empty", "is_not_empty"].includes(condition.operator || "equals");

  const groupedFields: Record<string, typeof fields> = {};
  for (const f of fields) {
    const g = f.group ?? "Other";
    if (!groupedFields[g]) groupedFields[g] = [];
    groupedFields[g].push(f);
  }

  return (
    <div className="flex flex-col gap-1.5 p-2.5 rounded-lg border border-gray-200 bg-gray-50/60">
      <div className="flex items-center gap-1.5">
        <Select value={condition.field || "email"} onValueChange={v => onChange({ ...condition, field: v, operator: "equals", value: "" })}>
          <SelectTrigger className="h-7 text-xs flex-1"><SelectValue placeholder="Select field" /></SelectTrigger>
          <SelectContent>
            {Object.entries(groupedFields).map(([group, items]) => (
              <div key={group}>
                <div className="px-2 py-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{group}</div>
                {items.map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
              </div>
            ))}
          </SelectContent>
        </Select>
        <button onClick={onDelete} className="p-1 text-gray-300 hover:text-red-400 shrink-0"><X className="w-3.5 h-3.5" /></button>
      </div>
      <Select value={condition.operator || "equals"} onValueChange={v => onChange({ ...condition, operator: v })}>
        <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          {operators.map(op => <SelectItem key={op.value} value={op.value}>{op.label}</SelectItem>)}
        </SelectContent>
      </Select>
      {showValue && (
        <Input className="h-7 text-xs" placeholder={isWebhook ? `e.g. successful` : "Value..."} value={condition.value || ""} onChange={e => onChange({ ...condition, value: e.target.value })} />
      )}
      {isWebhook && (
        <p className="text-[10px] text-indigo-500 font-mono">comparing: <strong>{condition.field}</strong></p>
      )}
    </div>
  );
}

function WebhookAuthSection({ cfg, setField }: { cfg: Record<string, any>; setField: (k: string, v: any) => void }) {
  return (
    <>
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Content Type</Label>
        <Select value={cfg.contentType || "application/json"} onValueChange={v => setField("contentType", v)}>
          <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="application/json">application/json</SelectItem>
            <SelectItem value="application/x-www-form-urlencoded">application/x-www-form-urlencoded</SelectItem>
            <SelectItem value="text/plain">text/plain</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Authentication</Label>
        <Select value={cfg.authType || "none"} onValueChange={v => setField("authType", v)}>
          <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">None</SelectItem>
            <SelectItem value="api_key">API Key</SelectItem>
            <SelectItem value="bearer">Bearer Token</SelectItem>
            <SelectItem value="basic">Basic Auth</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {cfg.authType === "api_key" && (
        <div className="rounded-lg bg-gray-50 p-3 border border-gray-200 space-y-2">
          <div className="space-y-1">
            <Label className="text-xs text-gray-500">Header Name</Label>
            <Input className="h-7 text-xs" placeholder="X-API-Key" value={cfg.authHeaderName || ""} onChange={e => setField("authHeaderName", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-gray-500">API Key</Label>
            <Input className="h-7 text-xs" type="password" placeholder="your-secret-key" value={cfg.authKey || ""} onChange={e => setField("authKey", e.target.value)} />
          </div>
        </div>
      )}
      {cfg.authType === "bearer" && (
        <div className="rounded-lg bg-gray-50 p-3 border border-gray-200 space-y-1">
          <Label className="text-xs text-gray-500">Bearer Token</Label>
          <Input className="h-7 text-xs" type="password" placeholder="eyJhbGciOi..." value={cfg.authToken || ""} onChange={e => setField("authToken", e.target.value)} />
        </div>
      )}
      {cfg.authType === "basic" && (
        <div className="rounded-lg bg-gray-50 p-3 border border-gray-200 space-y-2">
          <div className="space-y-1">
            <Label className="text-xs text-gray-500">Username</Label>
            <Input className="h-7 text-xs" value={cfg.authUsername || ""} onChange={e => setField("authUsername", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-gray-500">Password</Label>
            <Input className="h-7 text-xs" type="password" value={cfg.authPassword || ""} onChange={e => setField("authPassword", e.target.value)} />
          </div>
        </div>
      )}
    </>
  );
}

// ─── Custom Node Components ───────────────────────────────────────────────────

const ACCENT_COLORS: Record<string, { bar: string; iconBg: string; iconText: string; badge: string; badgeText: string; ring: string }> = {
  trigger:   { bar: "bg-amber-400",  iconBg: "bg-amber-100",   iconText: "text-amber-600",  badge: "bg-amber-100",   badgeText: "text-amber-700",  ring: "ring-amber-400" },
  messaging: { bar: "bg-blue-500",   iconBg: "bg-blue-100",    iconText: "text-blue-600",   badge: "bg-blue-100",    badgeText: "text-blue-700",   ring: "ring-blue-400" },
  contact:   { bar: "bg-violet-500", iconBg: "bg-violet-100",  iconText: "text-violet-600", badge: "bg-violet-100",  badgeText: "text-violet-700", ring: "ring-violet-400" },
  flow:      { bar: "bg-emerald-500",iconBg: "bg-emerald-100", iconText: "text-emerald-600",badge: "bg-emerald-100", badgeText: "text-emerald-700",ring: "ring-emerald-400" },
};

function FlowNode({ id, data, selected }: NodeProps) {
  const nd = data as unknown as FlowNodeData;
  const cat = nd.category;
  const ac = ACCENT_COLORS[cat] ?? ACCENT_COLORS.flow;
  const icon = ICON_MAP[nd.stepType];
  const isTrigger = cat === "trigger";
  const actionDef = ACTIONS.find(a => a.type === nd.stepType);
  const categoryLabel = isTrigger ? "Trigger" : (actionDef?.category ?? "");
  const desc = isTrigger
    ? TRIGGERS.find(t => t.type === nd.stepType)?.desc
    : actionDef?.desc;

  return (
    <div
      className={cn(
        "relative w-[268px] bg-white rounded-xl shadow-md border border-gray-200 cursor-pointer transition-all overflow-visible group",
        "hover:shadow-lg hover:border-gray-300",
        selected && cn("ring-2 ring-offset-1", ac.ring)
      )}
      onClick={() => nd.onSelect?.(id)}
    >
      {/* Hover delete button */}
      <button
        className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50 hover:border-red-300 hover:text-red-500 text-gray-400 z-10"
        onClick={(e) => { e.stopPropagation(); nd.onDelete?.(id); }}
      >
        <X className="w-3 h-3" />
      </button>
      {!isTrigger && (
        <Handle type="target" position={Position.Top}
          className="!bg-white !w-3 !h-3 !border-2 !border-gray-300 !top-[-6px]" />
      )}
      {/* Left accent bar + content */}
      <div className="flex">
        <div className={cn("w-1 shrink-0 rounded-l-xl", ac.bar)} />
        <div className="flex-1 px-3.5 py-3 flex items-center gap-3">
          {/* Icon container */}
          <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center shrink-0 shadow-sm", ac.iconBg)}>
            <span className={cn("w-4.5 h-4.5", ac.iconText)}>{icon}</span>
          </div>
          {/* Text */}
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-[13px] text-gray-900 truncate leading-tight">{nd.label}</div>
            {desc && (
              <div className="text-[11px] text-gray-400 mt-0.5 truncate leading-tight">{desc}</div>
            )}
          </div>
          {/* Category pill */}
          <div className={cn("text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0", ac.badge, ac.badgeText)}>
            {categoryLabel}
          </div>
        </div>
      </div>
      <Handle type="source" position={Position.Bottom}
        className="!bg-white !w-3 !h-3 !border-2 !border-gray-300 !bottom-[-6px]" />
    </div>
  );
}

function AddTriggerNode(_: NodeProps) {
  return (
    <div className="w-[268px] bg-white rounded-xl border-2 border-dashed border-amber-300 cursor-pointer group hover:border-amber-400 hover:shadow-md transition-all overflow-hidden">
      <Handle type="target" position={Position.Top} className="!opacity-0 !pointer-events-none" />
      <div className="flex">
        <div className="w-1 shrink-0 rounded-l-xl bg-amber-300 group-hover:bg-amber-400 transition-colors" />
        <div className="flex-1 px-3.5 py-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-50 border-2 border-dashed border-amber-300 group-hover:border-amber-400 group-hover:bg-amber-100 flex items-center justify-center shrink-0 transition-all">
            <Plus className="w-4 h-4 text-amber-500 group-hover:text-amber-600" />
          </div>
          <div>
            <div className="font-semibold text-[13px] text-amber-700 leading-tight">Add Trigger</div>
            <div className="text-[11px] text-amber-400 leading-tight mt-0.5">Click to choose event</div>
          </div>
        </div>
      </div>
      <Handle type="source" position={Position.Bottom}
        className="!bg-white !w-3 !h-3 !border-2 !border-amber-300 !bottom-[-6px]" />
    </div>
  );
}

function AddActionNode(_: NodeProps) {
  return (
    <div className="w-[268px] bg-white rounded-xl border-2 border-dashed border-gray-200 cursor-pointer group hover:border-blue-300 hover:shadow-md transition-all overflow-hidden">
      <Handle type="target" position={Position.Top}
        className="!bg-white !w-3 !h-3 !border-2 !border-gray-200 !top-[-6px]" />
      <div className="flex">
        <div className="w-1 shrink-0 rounded-l-xl bg-gray-200 group-hover:bg-blue-400 transition-colors" />
        <div className="flex-1 px-3.5 py-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gray-50 border-2 border-dashed border-gray-200 group-hover:border-blue-300 group-hover:bg-blue-50 flex items-center justify-center shrink-0 transition-all">
            <Plus className="w-4 h-4 text-gray-400 group-hover:text-blue-500" />
          </div>
          <div>
            <div className="font-semibold text-[13px] text-gray-400 group-hover:text-gray-600 leading-tight transition-colors">Add Action</div>
            <div className="text-[11px] text-gray-300 group-hover:text-gray-400 leading-tight mt-0.5 transition-colors">Click to add a step</div>
          </div>
        </div>
      </div>
      <Handle type="source" position={Position.Bottom}
        className="!bg-white !w-3 !h-3 !border-2 !border-gray-200 !bottom-[-6px]" />
    </div>
  );
}

function BranchHeaderNode({ data }: NodeProps) {
  const d = data as unknown as { name: string; isElse?: boolean };
  return (
    <div className={cn(
      "px-5 py-1.5 rounded-full border-2 text-[11px] font-bold select-none shadow-sm",
      d.isElse
        ? "border-gray-300 bg-gray-50 text-gray-500"
        : "border-emerald-400 bg-emerald-50 text-emerald-700"
    )}>
      <Handle type="target" position={Position.Top} className="!bg-white !w-2.5 !h-2.5 !border-2 !border-gray-300" />
      {d.name}
      <Handle type="source" position={Position.Bottom} className="!bg-white !w-2.5 !h-2.5 !border-2 !border-gray-300" />
    </div>
  );
}

function EndNode() {
  return (
    <div className="flex items-center justify-center">
      <Handle type="target" position={Position.Top} className="!bg-white !w-3 !h-3 !border-2 !border-gray-300 !top-[-6px]" />
      <div className="bg-white border-2 border-gray-200 rounded-full px-10 py-2 text-[11px] font-bold text-gray-400 tracking-[0.2em] shadow-sm select-none">
        END
      </div>
    </div>
  );
}

const nodeTypes = {
  flowNode: FlowNode,
  addTriggerNode: AddTriggerNode,
  addActionNode: AddActionNode,
  branchHeaderNode: BranchHeaderNode,
  endNode: EndNode,
};

// ─── Right Panels ─────────────────────────────────────────────────────────────

function StepPicker({ title, items, onSelect, onClose }: {
  title: string;
  items: { type: string; label: string; desc: string; category?: string }[];
  onSelect: (type: string) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const filtered = items.filter(i =>
    i.label.toLowerCase().includes(search.toLowerCase()) ||
    i.desc.toLowerCase().includes(search.toLowerCase())
  );
  const grouped = filtered.reduce<Record<string, typeof filtered>>((acc, item) => {
    const g = item.category ?? "Triggers";
    acc[g] = acc[g] ?? [];
    acc[g].push(item);
    return acc;
  }, {});

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <h3 className="font-semibold text-gray-900 text-sm">{title}</h3>
        <button onClick={onClose} className="p-1 rounded hover:bg-gray-100"><X className="w-4 h-4 text-gray-400" /></button>
      </div>
      <div className="px-4 py-3 border-b border-gray-100">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input
            className="pl-9 h-8 text-sm"
            placeholder={`Search ${title.toLowerCase()}...`}
            value={search}
            onChange={e => setSearch(e.target.value)}
            autoFocus
          />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-2">
        {Object.entries(grouped).map(([group, groupItems]) => (
          <div key={group} className="mb-4">
            {Object.keys(grouped).length > 1 && (
              <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400 px-1 mb-2 mt-1">{group}</div>
            )}
            {groupItems.map(item => {
              const cat = getCategoryForType(item.type);
              const ac = ACCENT_COLORS[cat] ?? ACCENT_COLORS.flow;
              return (
                <button
                  key={item.type}
                  onClick={() => onSelect(item.type)}
                  className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl hover:bg-gray-50 text-left transition-colors group mb-1 border border-transparent hover:border-gray-100 hover:shadow-sm"
                >
                  <span className={cn("p-2 rounded-lg shrink-0", ac.iconBg, ac.iconText)}>
                    {ICON_MAP[item.type]}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-semibold text-gray-800 group-hover:text-gray-900 leading-tight">{item.label}</div>
                    <div className="text-[11px] text-gray-400 mt-0.5 leading-tight">{item.desc}</div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-gray-400 mt-1 shrink-0" />
                </button>
              );
            })}
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="text-sm text-gray-400 text-center py-8">No results found</div>
        )}
      </div>
    </div>
  );
}

const ACCOUNT_TAGS = ["hot-lead", "follow-up", "cold", "qualified", "unresponsive", "vip"];

interface EmailTemplate { id: number; name: string; subject?: string; }

function NodeInspector({ nodeId, data, onChange, onDelete, onClose, accountId, flowId }: {
  nodeId: string;
  data: FlowNodeData;
  onChange: (id: string, partial: Partial<FlowNodeData>) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
  accountId: number;
  flowId: number;
}) {
  const cat = data.category;
  const ac = ACCENT_COLORS[cat] ?? ACCENT_COLORS.flow;
  const isTrigger = cat === "trigger";
  const [cfg, setCfg] = useState<Record<string, any>>(data.config ?? {});
  const [label, setLabel] = useState(data.label);
  const [emailTemplates, setEmailTemplates] = useState<EmailTemplate[]>([]);
  const [templatesLoaded, setTemplatesLoaded] = useState(false);
  const [accountForms, setAccountForms] = useState<{ id: number; name: string }[]>([]);
  const [accountPipelines, setAccountPipelines] = useState<{ id: number; name: string; stages: { id: string; name: string; order: number }[] }[]>([]);
  const [lastWebhookPayload, setLastWebhookPayload] = useState<Record<string, unknown> | null>(null);
  const [lastWebhookReceivedAt, setLastWebhookReceivedAt] = useState<string | null>(null);
  const [webhookHistory, setWebhookHistory] = useState<Array<{ id: string; body: Record<string, unknown>; receivedAt: string }>>([]);
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [testPayload, setTestPayload] = useState('{\n  "name": "John Smith",\n  "email": "john@example.com",\n  "phone": "+1 555 000 0000"\n}');
  const [testSending, setTestSending] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  const smsRef = useRef<HTMLTextAreaElement>(null);
  const emailSubjectRef = useRef<HTMLInputElement>(null);
  const emailBodyRef = useRef<HTMLTextAreaElement>(null);
  const dmMsgRef = useRef<HTMLTextAreaElement>(null);
  const updateFieldValueRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (data.stepType === "action_email") {
      apiFetch<EmailTemplate[]>(`/accounts/${accountId}/email-templates`)
        .then(t => { setEmailTemplates(t); setTemplatesLoaded(true); })
        .catch(() => setTemplatesLoaded(true));
    }
  }, [data.stepType, accountId]);

  useEffect(() => {
    if (data.stepType === "trigger_form_submitted") {
      apiFetch<{ id: number; name: string }[]>(`/accounts/${accountId}/forms`)
        .then(f => setAccountForms(f))
        .catch(() => {});
    }
  }, [data.stepType, accountId]);

  useEffect(() => {
    if (data.stepType === "trigger_pipeline_stage" || data.stepType === "action_pipeline_stage") {
      apiFetch<{ id: number; name: string; stages: { id: string; name: string; order: number }[] }[]>(`/accounts/${accountId}/pipelines`)
        .then(p => setAccountPipelines(p))
        .catch(() => {});
    }
  }, [data.stepType, accountId]);

  useEffect(() => {
    apiFetch<{ payload: Record<string, unknown> | null; receivedAt: string | null }>(`/flows/${flowId}/last-webhook`)
      .then(r => { setLastWebhookPayload(r.payload); setLastWebhookReceivedAt(r.receivedAt); })
      .catch(() => {});
  }, [flowId]);

  const fetchWebhookHistory = () => {
    setHistoryLoading(true);
    apiFetch<{ history: Array<{ id: string; body: Record<string, unknown>; receivedAt: string }> }>(`/flows/${flowId}/webhook-history`)
      .then(r => {
        setWebhookHistory(r.history);
        if (r.history.length > 0 && !selectedHistoryId) {
          setSelectedHistoryId(r.history[0].id);
          setLastWebhookPayload(r.history[0].body);
        }
      })
      .catch(() => {})
      .finally(() => setHistoryLoading(false));
  };

  useEffect(() => {
    fetchWebhookHistory();
  }, [flowId]);

  const webhookKeys = lastWebhookPayload ? Object.keys(lastWebhookPayload) : [];

  const filterFields: { value: string; label: string; group: string }[] = [
    { group: "Standard Fields", value: "contact_type", label: "Contact Type" },
    { group: "Standard Fields", value: "email", label: "Email" },
    { group: "Standard Fields", value: "phone", label: "Phone" },
    { group: "Standard Fields", value: "tags", label: "Tag" },
    { group: "Custom Field", value: "message", label: "Message" },
    ...(webhookKeys.length > 0
      ? webhookKeys.map(key => ({ group: "Webhook Data", value: `webhook.${key}`, label: key }))
      : [{ group: "Webhook Data", value: "webhook.field", label: "Webhook Field (send test to see fields)" }]),
  ];

  function setField(key: string, value: any) {
    const next = { ...cfg, [key]: value };
    setCfg(next);
    onChange(nodeId, { config: next });
  }

  useEffect(() => {
    setCfg(data.config ?? {});
    setLabel(data.label);
  }, [nodeId]);

  function handleLabelChange(v: string) {
    setLabel(v);
    onChange(nodeId, { label: v });
  }

  const webhookUrl = `${window.location.origin}/api/flows/${flowId}/inbound-trigger`;

  return (
    <div className="flex flex-col h-full">
      {/* Inspector Header */}
      <div className={cn("flex items-center justify-between px-4 py-3 border-b border-gray-100")}>
        <div className="flex items-center gap-3">
          <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-sm", ac.iconBg)}>
            <span className={ac.iconText}>{ICON_MAP[data.stepType]}</span>
          </div>
          <div>
            <div className={cn("text-[10px] font-bold uppercase tracking-widest", ac.badgeText)}>{isTrigger ? "Trigger" : "Action"}</div>
            <div className="text-[13px] font-semibold text-gray-900 leading-tight">{getDefaultLabel(data.stepType)}</div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => onDelete(nodeId)} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-300 hover:text-red-500 transition-colors">
            <Trash2 className="w-4 h-4" />
          </button>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-300 hover:text-gray-600 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {/* Action Name (for actions only) */}
        {!isTrigger && (
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Action Name</Label>
            <Input
              className="h-8 text-sm"
              value={label}
              onChange={e => handleLabelChange(e.target.value)}
              placeholder="Give this action a name..."
            />
            <p className="text-xs text-gray-400">Rename this action for easier identification in your flow.</p>
          </div>
        )}

        {/* ── Trigger configs ── */}
        {data.stepType === "trigger_contact_created" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Filters</Label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400">Logic:</span>
                <Select value={cfg.filterLogic || "AND"} onValueChange={v => setField("filterLogic", v)}>
                  <SelectTrigger className="h-6 text-xs w-16"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="AND">AND</SelectItem>
                    <SelectItem value="OR">OR</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <p className="text-xs text-gray-400">Only trigger when new contacts match these conditions. Leave empty to trigger for all new contacts.</p>
            <div className="space-y-2">
              {((cfg.filters || []) as Condition[]).map((f, i) => (
                <ConditionRow
                  key={i}
                  condition={f}
                  fields={FILTER_FIELDS}
                  onChange={updated => {
                    const filters = [...(cfg.filters || [])];
                    filters[i] = updated;
                    setField("filters", filters);
                  }}
                  onDelete={() => {
                    const filters = (cfg.filters || []).filter((_: any, j: number) => j !== i);
                    setField("filters", filters);
                  }}
                />
              ))}
            </div>
            <Button
              size="sm"
              variant="outline"
              className="w-full h-7 text-xs border-dashed"
              onClick={() => setField("filters", [...(cfg.filters || []), { field: "email", operator: "equals", value: "" }])}
            >
              <Plus className="w-3 h-3 mr-1" /> Add Filter
            </Button>
          </div>
        )}

        {data.stepType === "trigger_tag_added" && (
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Tag Name</Label>
            <Select value={cfg.tag || ""} onValueChange={v => setField("tag", v)}>
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Any tag addition" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="any_tag">Any tag addition</SelectItem>
                {ACCOUNT_TAGS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}

        {data.stepType === "trigger_lead_score_changed" && (
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Score Value</Label>
            <Select value={cfg.score || "any"} onValueChange={v => setField("score", v)}>
              <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any score change</SelectItem>
                <SelectItem value="cool">Cool</SelectItem>
                <SelectItem value="warm">Warm</SelectItem>
                <SelectItem value="hot">Hot</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {data.stepType === "trigger_inbound_webhook" && (
          <div className="space-y-4">
            {/* Webhook URL */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">URL (POST/GET/PUT)</Label>
              <div className="flex gap-2">
                <Input className="h-8 text-[11px] font-mono bg-gray-50" value={webhookUrl} readOnly />
                <Button size="sm" variant="outline" className="h-8 shrink-0 text-xs"
                  onClick={() => navigator.clipboard.writeText(webhookUrl)}>Copy</Button>
              </div>
              <p className="text-xs text-gray-400">We've generated a custom URL for you to send requests to.</p>
            </div>

            {/* Mapping Reference — GHL style */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Mapping Reference</Label>
              <div className="flex gap-2">
                <Select
                  value={selectedHistoryId ?? ""}
                  onValueChange={id => {
                    setSelectedHistoryId(id);
                    const entry = webhookHistory.find(h => h.id === id);
                    if (entry) setLastWebhookPayload(entry.body);
                  }}
                >
                  <SelectTrigger className="h-8 text-xs flex-1">
                    <SelectValue placeholder="Select reference payload" />
                  </SelectTrigger>
                  <SelectContent>
                    {webhookHistory.length === 0 && (
                      <SelectItem value="_none" disabled>No requests received yet</SelectItem>
                    )}
                    {webhookHistory.map(h => (
                      <SelectItem key={h.id} value={h.id}>
                        ({new Date(h.receivedAt).toLocaleString()}) Request {h.id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  size="sm" variant="outline" className="h-8 shrink-0 text-xs gap-1"
                  disabled={historyLoading}
                  onClick={fetchWebhookHistory}
                >
                  {historyLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <History className="w-3 h-3" />}
                  {historyLoading ? "Checking..." : "Check for new"}
                </Button>
              </div>

              {/* Payload body viewer */}
              {lastWebhookPayload && selectedHistoryId ? (
                <div className="rounded-md border bg-[#1e1e2e] p-3 max-h-52 overflow-auto">
                  <pre className="text-[11px] font-mono leading-relaxed whitespace-pre-wrap">
                    {JSON.stringify(lastWebhookPayload, null, 2).split("\n").map((line, i) => {
                      const keyMatch = line.match(/^(\s*)("[\w]+")(\s*:\s*)(.*)$/);
                      if (keyMatch) {
                        const [, indent, key, colon, val] = keyMatch;
                        const isStr = val.startsWith('"');
                        return (
                          <span key={i} className="block">
                            <span className="text-gray-500">{indent}</span>
                            <span className="text-blue-300">{key}</span>
                            <span className="text-gray-400">{colon}</span>
                            <span className={isStr ? "text-green-300" : "text-orange-300"}>{val}</span>
                          </span>
                        );
                      }
                      return <span key={i} className="block text-gray-400">{line}</span>;
                    })}
                  </pre>
                </div>
              ) : (
                <div className="rounded-md border border-dashed bg-gray-50 p-4 text-center space-y-1">
                  <p className="text-xs text-gray-500 font-medium">No payload received yet</p>
                  <p className="text-xs text-gray-400">Send a test request below, then click "Check for new".</p>
                </div>
              )}
            </div>

            {/* Available Variables */}
            {lastWebhookPayload && Object.keys(lastWebhookPayload).length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Available Variables</Label>
                <div className="rounded-md border bg-gray-50 p-2 space-y-1 max-h-36 overflow-y-auto">
                  {Object.keys(lastWebhookPayload).map(key => (
                    <div key={key} className="flex items-center gap-2">
                      <code
                        className="text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 px-1.5 py-0.5 rounded cursor-pointer hover:bg-indigo-100 font-mono shrink-0"
                        onClick={() => navigator.clipboard.writeText(`{{webhook.${key}}}`)}
                        title="Click to copy"
                      >
                        {`{{webhook.${key}}}`}
                      </code>
                      <span className="text-xs text-gray-500 truncate">{String(lastWebhookPayload[key]).slice(0, 35)}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-400">Click any variable to copy. Use in SMS, Email, and other actions.</p>
              </div>
            )}

            {/* Send Test */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Send Test Payload</Label>
              <Textarea
                className="text-xs font-mono min-h-[80px] resize-y"
                value={testPayload}
                onChange={e => setTestPayload(e.target.value)}
                spellCheck={false}
              />
              {testResult && (
                <p className={`text-xs ${testResult.startsWith("Error") ? "text-red-500" : "text-green-600"}`}>{testResult}</p>
              )}
              <Button
                size="sm"
                className="w-full h-8 text-xs"
                disabled={testSending}
                onClick={async () => {
                  setTestSending(true);
                  setTestResult(null);
                  try {
                    const body = JSON.parse(testPayload);
                    const r = await fetch(webhookUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
                    const data = await r.json();
                    setTestResult(r.ok ? `Sent. Click "Check for new" to see the payload.` : `Error: ${data.error ?? r.statusText}`);
                    setTimeout(() => fetchWebhookHistory(), 500);
                  } catch (e: any) {
                    setTestResult(`Error: ${e.message ?? "Invalid JSON or request failed"}`);
                  }
                  setTestSending(false);
                }}
              >
                {testSending ? "Sending..." : "Send Test"}
              </Button>
            </div>
          </div>
        )}

        {data.stepType === "trigger_form_submitted" && (
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Form</Label>
            <Select
              value={cfg.formId || "any"}
              onValueChange={v => setField("formId", v === "any" ? "" : v)}
            >
              <SelectTrigger className="h-8 text-sm">
                <SelectValue placeholder="Any Form" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any Form</SelectItem>
                {accountForms.map(f => (
                  <SelectItem key={f.id} value={String(f.id)}>{f.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-gray-400">Select a form, or leave as "Any Form" to match all submissions.</p>
          </div>
        )}

        {data.stepType === "trigger_appointment_booked" && (
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Calendar ID (optional)</Label>
            <Input
              className="h-8 text-sm"
              placeholder="Leave blank to match any calendar"
              value={cfg.calendarId || ""}
              onChange={e => setField("calendarId", e.target.value)}
            />
            <p className="text-xs text-gray-400">Fires when a booking is confirmed on this calendar. Leave blank to trigger for all calendars.</p>
          </div>
        )}

        {data.stepType === "trigger_pipeline_stage" && (() => {
          const selectedPipeline = accountPipelines.find(p => String(p.id) === cfg.pipelineId);
          const stageOptions = selectedPipeline
            ? [...selectedPipeline.stages].sort((a, b) => a.order - b.order)
            : accountPipelines.flatMap(p => [...p.stages].sort((a, b) => a.order - b.order));
          return (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">In Pipeline</Label>
                <Select
                  value={cfg.pipelineId || "any"}
                  onValueChange={v => { setField("pipelineId", v === "any" ? "" : v); setField("toStage", ""); }}
                >
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Any Pipeline" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any Pipeline</SelectItem>
                    {accountPipelines.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Stage Moved To</Label>
                <Select
                  value={cfg.toStage || "any"}
                  onValueChange={v => setField("toStage", v === "any" ? "" : v)}
                >
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Any Stage" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any Stage</SelectItem>
                    {stageOptions.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Status</Label>
                <Select
                  value={cfg.status || "any"}
                  onValueChange={v => setField("status", v === "any" ? "" : v)}
                >
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Any Status" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any Status</SelectItem>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="won">Won</SelectItem>
                    <SelectItem value="lost">Lost</SelectItem>
                    <SelectItem value="abandoned">Abandoned</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          );
        })()}

        {/* ── Action configs ── */}

        {/* Send SMS */}
        {data.stepType === "action_sms" && (
          <>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Message</Label>
                <MergeTagPicker webhookKeys={webhookKeys} onInsert={v => insertAtCursor(smsRef.current, cfg.message || "", v, val => setField("message", val))} />
              </div>
              <Textarea
                ref={smsRef}
                className="text-sm min-h-[100px] resize-none"
                placeholder={"Hi {{contact.name}}, thanks for reaching out!"}
                value={cfg.message || ""}
                onChange={e => setField("message", e.target.value)}
              />
            </div>
            <MergeFields webhookKeys={webhookKeys} />
          </>
        )}

        {/* Send Email */}
        {data.stepType === "action_email" && (
          <>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Email Template</Label>
              <Select value={cfg.templateId || "none"} onValueChange={v => {
                const tpl = emailTemplates.find(t => String(t.id) === v);
                setField("templateId", v === "none" ? "" : v);
                if (tpl?.subject && (!cfg.subject || cfg.subject === "")) setField("subject", tpl.subject);
              }}>
                <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Write custom email" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Write custom email</SelectItem>
                  {!templatesLoaded && (
                    <SelectItem value="_loading" disabled>Loading templates...</SelectItem>
                  )}
                  {emailTemplates.map(t => (
                    <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {templatesLoaded && emailTemplates.length === 0 && (
                <p className="text-xs text-gray-400">No templates yet — create them in Email Templates to reuse here.</p>
              )}
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">From Name</Label>
                <MergeTagPicker webhookKeys={webhookKeys} onInsert={v => setField("fromName", (cfg.fromName || "") + v)} />
              </div>
              <Input className="h-8 text-sm" placeholder="{{location.name}}" value={cfg.fromName || ""} onChange={e => setField("fromName", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">From Email</Label>
              <Input className="h-8 text-sm" type="email" placeholder="noreply@yourdomain.com" value={cfg.fromEmail || ""} onChange={e => setField("fromEmail", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Reply-To Email</Label>
              <Input className="h-8 text-sm" type="email" placeholder="replies@yourdomain.com" value={cfg.replyTo || ""} onChange={e => setField("replyTo", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Subject</Label>
                <MergeTagPicker webhookKeys={webhookKeys} onInsert={v => insertAtCursor(emailSubjectRef.current, cfg.subject || "", v, val => setField("subject", val))} />
              </div>
              <Input ref={emailSubjectRef} className="h-8 text-sm" placeholder="Hi {{contact.name}}, thanks for reaching out" value={cfg.subject || ""} onChange={e => setField("subject", e.target.value)} />
            </div>
            {(!cfg.templateId || cfg.templateId === "none") && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Email Body</Label>
                  <MergeTagPicker webhookKeys={webhookKeys} onInsert={v => insertAtCursor(emailBodyRef.current, cfg.body || "", v, val => setField("body", val))} />
                </div>
                <Textarea ref={emailBodyRef} className="text-sm min-h-[140px] resize-none" placeholder={"Hello {{contact.name}},\n\nThank you for your interest..."} value={cfg.body || ""} onChange={e => setField("body", e.target.value)} />
              </div>
            )}
            {cfg.templateId && cfg.templateId !== "none" && (
              <div className="rounded-lg bg-blue-50 border border-blue-200 p-3">
                <p className="text-xs text-blue-700 font-medium">Template selected</p>
                <p className="text-xs text-blue-500 mt-0.5">The selected template's content will be used when this action runs. You can still override the subject above.</p>
              </div>
            )}
            <MergeFields webhookKeys={webhookKeys} />
          </>
        )}

        {/* Facebook / Instagram DM */}
        {(data.stepType === "action_fb_dm" || data.stepType === "action_insta_dm") && (
          <>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                {data.stepType === "action_fb_dm" ? "Recipient PSID" : "Recipient ID"}
              </Label>
              <Input className="h-8 text-sm" placeholder={data.stepType === "action_fb_dm" ? "Facebook User PSID" : "Instagram User ID"} value={cfg.recipientId || ""} onChange={e => setField("recipientId", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Message</Label>
                <MergeTagPicker webhookKeys={webhookKeys} onInsert={v => insertAtCursor(dmMsgRef.current, cfg.message || "", v, val => setField("message", val))} />
              </div>
              <Textarea ref={dmMsgRef} className="text-sm min-h-[100px] resize-none" placeholder="Hi {{contact.name}}!" value={cfg.message || ""} onChange={e => setField("message", e.target.value)} />
            </div>
            <MergeFields webhookKeys={webhookKeys} />
          </>
        )}

        {/* Add / Remove Tag */}
        {(data.stepType === "action_add_tag" || data.stepType === "action_remove_tag") && (
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
              {data.stepType === "action_add_tag" ? "Tags to Add" : "Tags to Remove"}
            </Label>
            <Select value={cfg.tag || ""} onValueChange={v => setField("tag", v)}>
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select tag" /></SelectTrigger>
              <SelectContent>
                {ACCOUNT_TAGS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input className="h-8 text-sm mt-1" placeholder="Or type custom tags, comma-separated" value={cfg.tags || ""} onChange={e => setField("tags", e.target.value)} />
            <p className="text-xs text-gray-400">Comma-separated for multiple tags.</p>
          </div>
        )}

        {/* Update Contact Field */}
        {data.stepType === "action_update_field" && (
          <>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Field</Label>
              <Select value={cfg.field || "name"} onValueChange={v => setField("field", v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["name","phone","email","address","score"].map(f => <SelectItem key={f} value={f}>{f.charAt(0).toUpperCase() + f.slice(1)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">New Value</Label>
                <MergeTagPicker webhookKeys={webhookKeys} onInsert={v => insertAtCursor(updateFieldValueRef.current, cfg.value || "", v, val => setField("value", val))} />
              </div>
              <Input ref={updateFieldValueRef} className="h-8 text-sm" placeholder="{{contact.name}} or {{webhook.fieldName}}" value={cfg.value || ""} onChange={e => setField("value", e.target.value)} />
              <p className="text-xs text-gray-400">For score: cool | warm | hot.</p>
            </div>
          </>
        )}

        {/* Outbound Webhook */}
        {data.stepType === "action_webhook" && (
          <>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Method</Label>
              <Select value={cfg.method || "POST"} onValueChange={v => setField("method", v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["POST","GET","PUT","PATCH","DELETE"].map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">URL</Label>
              <Input className="h-8 text-sm" placeholder="https://hooks.yourapp.com/..." value={cfg.url || ""} onChange={e => setField("url", e.target.value)} />
              <p className="text-xs text-gray-400">The external endpoint that will receive the data from this action.</p>
            </div>
            <WebhookAuthSection cfg={cfg} setField={setField} />

            {/* Custom Headers */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Custom Headers</Label>
                <Button size="sm" variant="outline" className="h-6 text-xs px-2"
                  onClick={() => { const rows = cfg.headers || []; setField("headers", [...rows, { key: "", value: "" }]); }}>
                  + Add Header
                </Button>
              </div>
              {(cfg.headers || []).length === 0 && (
                <p className="text-xs text-gray-400">Add custom HTTP headers sent with this request.</p>
              )}
              {(cfg.headers || []).map((row: any, i: number) => (
                <div key={i} className="flex gap-2">
                  <Input className="h-7 text-xs" placeholder="Header name" value={row.key} onChange={e => { const rows = [...(cfg.headers||[])]; rows[i] = {...rows[i], key: e.target.value}; setField("headers", rows); }} />
                  <Input className="h-7 text-xs" placeholder="Value" value={row.value} onChange={e => { const rows = [...(cfg.headers||[])]; rows[i] = {...rows[i], value: e.target.value}; setField("headers", rows); }} />
                  <button onClick={() => { const rows = (cfg.headers||[]).filter((_: any, j: number) => j !== i); setField("headers", rows); }} className="text-gray-400 hover:text-red-500 shrink-0"><X className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>

            {/* Custom Data / Body toggle */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Body Mode</Label>
                <Select value={cfg.bodyMode || "contact_data"} onValueChange={v => setField("bodyMode", v)}>
                  <SelectTrigger className="h-7 text-xs w-36"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="contact_data">Contact Data</SelectItem>
                    <SelectItem value="custom_data">Custom Key-Value</SelectItem>
                    <SelectItem value="raw_json">Raw JSON Body</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {(!cfg.bodyMode || cfg.bodyMode === "contact_data") && (
                <p className="text-xs text-gray-400 bg-gray-50 rounded p-2">Contact fields (name, email, phone, tags, etc.) will be sent automatically as JSON.</p>
              )}
              {cfg.bodyMode === "custom_data" && (
                <>
                  <div className="flex justify-end">
                    <Button size="sm" variant="outline" className="h-6 text-xs px-2"
                      onClick={() => { const rows = cfg.customData || []; setField("customData", [...rows, { key: "", value: "" }]); }}>
                      + Add Field
                    </Button>
                  </div>
                  {(cfg.customData || []).length === 0 && (
                    <p className="text-xs text-gray-400">Add key-value pairs to send as JSON in the request body.</p>
                  )}
                  {(cfg.customData || []).map((row: any, i: number) => (
                    <div key={i} className="flex gap-2">
                      <Input className="h-7 text-xs" placeholder="Key" value={row.key} onChange={e => { const rows = [...(cfg.customData||[])]; rows[i] = {...rows[i], key: e.target.value}; setField("customData", rows); }} />
                      <Input className="h-7 text-xs" placeholder="Value or {{contact.name}}" value={row.value} onChange={e => { const rows = [...(cfg.customData||[])]; rows[i] = {...rows[i], value: e.target.value}; setField("customData", rows); }} />
                      <button onClick={() => { const rows = (cfg.customData||[]).filter((_: any, j: number) => j !== i); setField("customData", rows); }} className="text-gray-400 hover:text-red-500 shrink-0"><X className="w-3.5 h-3.5" /></button>
                    </div>
                  ))}
                </>
              )}
              {cfg.bodyMode === "raw_json" && (
                <>
                  <Textarea
                    className="text-xs min-h-[140px] font-mono resize-none"
                    placeholder={'{\n  "contact": "{{contact.name}}",\n  "email": "{{contact.email}}",\n  "phone": "{{contact.phone}}"\n}'}
                    value={cfg.rawBody || ""}
                    onChange={e => setField("rawBody", e.target.value)}
                  />
                  <p className="text-xs text-gray-400">Use <code className="bg-gray-100 px-1 rounded">{"{{contact.name}}"}</code> merge fields in your JSON payload.</p>
                </>
              )}
            </div>
          </>
        )}

        {/* Wait / Delay */}
        {data.stepType === "action_wait" && (
          <>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Wait Mode</Label>
              <Select value={cfg.mode || "duration"} onValueChange={v => setField("mode", v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="duration">For Duration</SelectItem>
                  <SelectItem value="until_time">Until Time of Day</SelectItem>
                  <SelectItem value="business_hours">Business Hours Gate</SelectItem>
                  <SelectItem value="appointment_before">Before Appointment</SelectItem>
                  <SelectItem value="appointment_after">After Appointment</SelectItem>
                  <SelectItem value="appointment_exact">Exact Appointment Time</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {(!cfg.mode || cfg.mode === "duration") && (
              <div className="flex gap-2">
                <div className="flex-1 space-y-1.5">
                  <Label className="text-xs text-gray-600">Duration</Label>
                  <Input className="h-8 text-sm" type="number" placeholder="5" value={cfg.duration || ""} onChange={e => setField("duration", e.target.value)} />
                </div>
                <div className="flex-1 space-y-1.5">
                  <Label className="text-xs text-gray-600">Unit</Label>
                  <Select value={cfg.unit || "minutes"} onValueChange={v => setField("unit", v)}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {["seconds","minutes","hours","days"].map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            {cfg.mode === "until_time" && (
              <div className="space-y-1.5">
                <Label className="text-xs text-gray-600">Target Time (HH:MM, 24h)</Label>
                <Input className="h-8 text-sm" placeholder="09:00" value={cfg.until_time || ""} onChange={e => setField("until_time", e.target.value)} />
              </div>
            )}
            {(cfg.mode === "appointment_before" || cfg.mode === "appointment_after") && (
              <div className="space-y-3">
                <div className="flex gap-2">
                  {["months","days","hours","minutes"].map(u => (
                    <div key={u} className="flex-1 space-y-1">
                      <Label className="text-[10px] text-gray-500 capitalize">{u}</Label>
                      <Input className="h-7 text-xs" type="number" min="0" placeholder="0" value={cfg[`appt_${u}`] || ""} onChange={e => setField(`appt_${u}`, e.target.value)} />
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-gray-600">If already in the past</Label>
                  <Select value={cfg.pastBehavior || "next_step"} onValueChange={v => setField("pastBehavior", v)}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="next_step">Proceed to next step</SelectItem>
                      <SelectItem value="skip_all">Skip all remaining steps</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            {cfg.mode === "appointment_exact" && (
              <p className="text-xs text-gray-500 bg-gray-50 rounded p-2">Waits until the exact appointment time before continuing.</p>
            )}
            {cfg.mode === "business_hours" && (
              <p className="text-xs text-gray-500 bg-gray-50 rounded p-2">Mon–Fri, 9:00 AM – 5:00 PM. Waits until the next open window.</p>
            )}
          </>
        )}

        {/* If / Else — full branch editor */}
        {data.stepType === "action_if_else" && (
          <div className="space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 px-1">Branches</div>
            {((cfg.branches || DEFAULT_BRANCHES) as Branch[]).map((branch, bi) => {
              const updateBranch = (updated: Branch) => {
                const branches = [...(cfg.branches || DEFAULT_BRANCHES)] as Branch[];
                branches[bi] = updated;
                setField("branches", branches);
              };
              const deleteBranch = () => {
                const branches = ((cfg.branches || DEFAULT_BRANCHES) as Branch[]).filter((_, j) => j !== bi);
                setField("branches", branches);
              };
              return (
                <div key={branch.id} className="rounded-lg border border-gray-200 bg-white overflow-hidden">
                  {/* Branch header */}
                  <div className="flex items-center gap-2 px-3 py-2 bg-gray-50 border-b border-gray-100">
                    <Input
                      className="h-6 text-xs font-semibold flex-1 bg-transparent border-none shadow-none focus-visible:ring-0 p-0"
                      value={branch.name}
                      readOnly={branch.isElse}
                      onChange={e => updateBranch({ ...branch, name: e.target.value })}
                    />
                    {!branch.isElse && (
                      <button onClick={deleteBranch} className="p-0.5 text-gray-300 hover:text-red-400 shrink-0">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {/* Conditions */}
                  {!branch.isElse && (
                    <div className="p-3 space-y-2">
                      {(branch.conditions.length === 0
                        ? [{ field: "tags", operator: "contains", value: "" } as Condition]
                        : branch.conditions
                      ).map((c, ci) => (
                        <ConditionRow
                          key={ci}
                          condition={c}
                          fields={filterFields}
                          onChange={updated => {
                            const conds = [...(branch.conditions.length ? branch.conditions : [{ field: "tags", operator: "contains", value: "" }])];
                            conds[ci] = updated;
                            updateBranch({ ...branch, conditions: conds });
                          }}
                          onDelete={() => {
                            const conds = branch.conditions.filter((_, j) => j !== ci);
                            updateBranch({ ...branch, conditions: conds });
                          }}
                        />
                      ))}
                      {/* AND/OR logic row + add segment */}
                      <div className="flex items-center gap-2 pt-1">
                        <Select value={branch.logic} onValueChange={v => updateBranch({ ...branch, logic: v as "AND" | "OR" })}>
                          <SelectTrigger className="h-6 w-16 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="AND">AND</SelectItem>
                            <SelectItem value="OR">OR</SelectItem>
                          </SelectContent>
                        </Select>
                        <button
                          onClick={() => updateBranch({ ...branch, conditions: [...branch.conditions, { field: "tags", operator: "contains", value: "" }] })}
                          className="text-xs text-blue-500 hover:text-blue-700 flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <button
                        onClick={() => updateBranch({ ...branch, conditions: [...branch.conditions, { field: "tags", operator: "contains", value: "" }] })}
                        className="text-xs text-blue-500 hover:text-blue-700 flex items-center gap-1 pt-1"
                      >
                        <Plus className="w-3 h-3" /> Add Segment
                      </button>
                    </div>
                  )}
                  {branch.isElse && (
                    <div className="px-3 py-2 text-xs text-gray-400 italic">Runs when no other branch matches.</div>
                  )}
                </div>
              );
            })}
            <button
              onClick={() => {
                const branches = [...((cfg.branches || DEFAULT_BRANCHES) as Branch[])];
                const elseIdx = branches.findIndex(b => b.isElse);
                const newBranch: Branch = { id: `b${Date.now()}`, name: `Branch ${branches.filter(b => !b.isElse).length + 1}`, conditions: [], logic: "AND" };
                if (elseIdx >= 0) branches.splice(elseIdx, 0, newBranch);
                else branches.push(newBranch);
                setField("branches", branches);
              }}
              className="w-full flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-blue-600 border border-dashed border-blue-300 rounded-lg hover:bg-blue-50 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Add Branch
            </button>
          </div>
        )}

        {/* Set Event Start Date */}
        {data.stepType === "action_set_event_date" && (
          <>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Date Source</Label>
              <Select value={cfg.dateField || "appointment_date"} onValueChange={v => setField("dateField", v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="appointment_date">Appointment Date</SelectItem>
                  <SelectItem value="custom_date">Custom Date / Time</SelectItem>
                  <SelectItem value="birthday">Birthday</SelectItem>
                  <SelectItem value="renewal_date">Renewal Date</SelectItem>
                  <SelectItem value="created_at">Contact Created Date</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {cfg.dateField === "custom_date" && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Event Date & Time</Label>
                  <Input
                    type="datetime-local"
                    className="h-8 text-sm"
                    value={cfg.customDate || ""}
                    onChange={e => setField("customDate", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Timezone</Label>
                  <Select value={cfg.timezone || "America/New_York"} onValueChange={v => setField("timezone", v)}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="America/New_York">Eastern (ET)</SelectItem>
                      <SelectItem value="America/Chicago">Central (CT)</SelectItem>
                      <SelectItem value="America/Denver">Mountain (MT)</SelectItem>
                      <SelectItem value="America/Los_Angeles">Pacific (PT)</SelectItem>
                      <SelectItem value="UTC">UTC</SelectItem>
                      <SelectItem value="Europe/London">London (GMT)</SelectItem>
                      <SelectItem value="Europe/Paris">Central European (CET)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
            <p className="text-xs text-gray-400 bg-gray-50 rounded p-2">This date is used as the reference point for Wait steps configured with before/after appointment offsets.</p>
          </>
        )}

        {/* Pipeline Stage Change Action */}
        {data.stepType === "action_pipeline_stage" && (() => {
          const selectedPipeline = accountPipelines.find(p => String(p.id) === cfg.pipelineId);
          const stageOptions = selectedPipeline
            ? [...selectedPipeline.stages].sort((a, b) => a.order - b.order)
            : [];
          return (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">In Pipeline</Label>
                <Select
                  value={cfg.pipelineId || "none"}
                  onValueChange={v => { setField("pipelineId", v === "none" ? "" : v); setField("toStage", ""); }}
                >
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select Pipeline" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Select Pipeline</SelectItem>
                    {accountPipelines.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Move To Stage</Label>
                <Select
                  value={cfg.toStage || "none"}
                  onValueChange={v => setField("toStage", v === "none" ? "" : v)}
                  disabled={!cfg.pipelineId}
                >
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder={cfg.pipelineId ? "Select Stage" : "Select a pipeline first"} /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Select Stage</SelectItem>
                    {stageOptions.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Status</Label>
                <Select
                  value={cfg.status || "none"}
                  onValueChange={v => setField("status", v === "none" ? "" : v)}
                >
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="No Change" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Change</SelectItem>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="won">Won</SelectItem>
                    <SelectItem value="lost">Lost</SelectItem>
                    <SelectItem value="abandoned">Abandoned</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <p className="text-xs text-gray-400">Moves the contact's opportunity to the selected stage. If the contact has multiple deals, all deals in the selected pipeline will be updated.</p>
            </div>
          );
        })()}

        {/* Create Contact */}
        {data.stepType === "action_create_contact" && (
          <div className="space-y-3">
            <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Field Mapping</Label>
            <p className="text-xs text-gray-400">Map JSON keys from the inbound webhook payload to contact fields. Enter the exact key name from the payload.</p>

            {/* Payload preview + auto-fill */}
            {lastWebhookPayload && Object.keys(lastWebhookPayload).length > 0 && (
              <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-indigo-700">Last Received Payload Keys</span>
                  <button
                    type="button"
                    className="text-xs bg-indigo-600 text-white px-2 py-0.5 rounded hover:bg-indigo-700 transition-colors"
                    onClick={() => {
                      const p = lastWebhookPayload;
                      const keys = Object.keys(p);
                      const findKey = (...names: string[]) => names.find(n => keys.includes(n)) ?? "";
                      setField("map_name", findKey("name","full_name","customer_name","fullName","customerName"));
                      setField("map_email", findKey("email","email_address","emailAddress"));
                      setField("map_phone", findKey("phone","phone_number","phoneNumber","mobile"));
                      setField("map_company", findKey("company","organization","business","company_name","companyName"));
                      setField("map_source", findKey("source","channel","utm_source","utmSource"));
                      setField("map_notes", findKey("notes","message","description","comment","body"));
                    }}
                  >
                    Auto-fill
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {Object.entries(lastWebhookPayload).map(([key, val]) => (
                    <div key={key} className="flex items-center gap-1 bg-white border border-indigo-200 rounded px-1.5 py-0.5">
                      <span className="font-mono text-[10px] font-semibold text-indigo-700">{key}</span>
                      <span className="text-[10px] text-gray-400">= {String(val).slice(0, 25)}{String(val).length > 25 ? "…" : ""}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {!lastWebhookPayload && (
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                <p className="text-xs text-gray-400">Send a test payload to the Inbound Webhook trigger node to see available keys and use Auto-fill.</p>
              </div>
            )}

            {[
              { label: "Name", key: "map_name", placeholder: "name" },
              { label: "Email", key: "map_email", placeholder: "email" },
              { label: "Phone", key: "map_phone", placeholder: "phone" },
              { label: "Company", key: "map_company", placeholder: "company" },
              { label: "Source", key: "map_source", placeholder: "source" },
              { label: "Notes", key: "map_notes", placeholder: "message" },
            ].map(row => (
              <div key={row.key} className="flex items-center gap-2">
                <span className="text-xs w-16 shrink-0 text-gray-500">{row.label}</span>
                <div className="flex-1 relative">
                  <Input
                    className="h-7 text-xs"
                    placeholder={row.placeholder}
                    value={cfg[row.key] || ""}
                    onChange={e => setField(row.key, e.target.value)}
                  />
                  {cfg[row.key] && lastWebhookPayload && lastWebhookPayload[cfg[row.key]] !== undefined && (
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-green-600 font-semibold">
                      = {String(lastWebhookPayload[cfg[row.key]]).slice(0, 20)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MergeFields({ webhookKeys }: { webhookKeys?: string[] }) {
  const contactVars = ["{{contact.name}}", "{{contact.email}}", "{{contact.phone}}", "{{location.name}}"];
  const wbVars = (webhookKeys ?? []).map(k => `{{webhook.${k}}}`);
  const all = [...contactVars, ...wbVars];
  return (
    <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 space-y-2">
      <div className="text-xs font-semibold text-gray-500">Merge Fields</div>
      <div className="flex flex-wrap gap-1">
        {all.map(v => (
          <button
            key={v}
            type="button"
            title="Click to copy"
            className={`font-mono text-[10px] border rounded px-1.5 py-0.5 transition-colors ${
              v.startsWith("{{webhook.")
                ? "bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100"
                : "bg-white border-gray-200 text-gray-600 hover:bg-gray-100"
            }`}
            onClick={() => navigator.clipboard.writeText(v).catch(() => {})}
          >
            {v}
          </button>
        ))}
      </div>
      {wbVars.length > 0 && (
        <p className="text-[10px] text-indigo-500">Indigo variables come from the last received webhook payload. Click any token to copy.</p>
      )}
    </div>
  );
}

// ─── Enrollment History & Logs Tabs ──────────────────────────────────────────

interface EnrolledContact {
  id: number;
  contactId: number;
  status: string;
  enrolledAt: string;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
}

interface ExecutionLog {
  id: number;
  contactId: number;
  status: string;
  createdAt: string;
  completedResults: Array<{ type: string; ok: boolean; error?: string; note?: string }>;
  contactName: string | null;
  contactEmail: string | null;
}

function EnrollmentHistoryTab({ flowId }: { flowId: number }) {
  const [contacts, setContacts] = useState<EnrolledContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    apiFetch<EnrolledContact[]>(`/flows/${flowId}/contacts`)
      .then(setContacts)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [flowId]);

  const filtered = contacts.filter(c =>
    !search ||
    (c.contactName ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (c.contactEmail ?? "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-gray-900">Enrollment History</h3>
          <p className="text-sm text-gray-400 mt-0.5">Contacts that have been added to this flow</p>
        </div>
        <Badge variant="secondary">{contacts.length} contacts</Badge>
      </div>
      <div className="relative max-w-xs">
        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <Input className="pl-9 h-8 text-sm" placeholder="Search contacts..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 border border-gray-200 rounded-xl bg-white">
          <History className="w-8 h-8 text-gray-200 mx-auto mb-2" />
          <p className="text-sm font-medium text-gray-500">No contacts enrolled yet</p>
          <p className="text-xs text-gray-400 mt-1">Contacts will appear here once they enter this flow.</p>
        </div>
      ) : (
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left text-xs font-semibold text-gray-500 px-4 py-2.5">Contact</th>
                <th className="text-left text-xs font-semibold text-gray-500 px-4 py-2.5">Enrolled At</th>
                <th className="text-left text-xs font-semibold text-gray-500 px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-900">{r.contactName ?? "Unknown"}</div>
                    <div className="text-xs text-gray-400">{r.contactEmail ?? r.contactPhone ?? "—"}</div>
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs">
                    {new Date(r.enrolledAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium",
                      r.status === "completed" ? "bg-green-100 text-green-700" :
                      r.status === "running" ? "bg-blue-100 text-blue-700" :
                      r.status === "pending" ? "bg-gray-100 text-gray-600" :
                      "bg-red-100 text-red-700"
                    )}>{r.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ExecutionLogsTab({ flowId }: { flowId: number }) {
  const [executions, setExecutions] = useState<ExecutionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  useEffect(() => {
    apiFetch<ExecutionLog[]>(`/flows/${flowId}/executions`)
      .then(setExecutions)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [flowId]);

  function toggle(id: number) {
    setExpanded(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function labelForType(type: string): string {
    return getDefaultLabel(type);
  }

  const allStepResults = executions.flatMap(ex =>
    (ex.completedResults ?? []).map(r => ({ ...r, executionId: ex.id, contact: ex.contactName, time: ex.createdAt }))
  );

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-gray-900">Execution Logs</h3>
          <p className="text-sm text-gray-400 mt-0.5">Step-by-step tracking — hover error entries to see details</p>
        </div>
        <Badge variant="secondary">{allStepResults.length} step runs</Badge>
      </div>
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
        </div>
      ) : executions.length === 0 ? (
        <div className="text-center py-12 border border-gray-200 rounded-xl bg-white">
          <Activity className="w-8 h-8 text-gray-200 mx-auto mb-2" />
          <p className="text-sm font-medium text-gray-500">No executions recorded yet</p>
          <p className="text-xs text-gray-400 mt-1">Executions appear here when contacts run through this flow.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {executions.map(ex => (
            <div key={ex.id} className="border border-gray-200 rounded-xl bg-white overflow-hidden">
              <button
                onClick={() => toggle(ex.id)}
                className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className={cn("w-2 h-2 rounded-full shrink-0",
                    ex.status === "completed" ? "bg-green-500" :
                    ex.status === "pending" ? "bg-amber-500" : "bg-red-500"
                  )} />
                  <div className="text-left">
                    <div className="text-sm font-medium text-gray-900">{ex.contactName ?? "Unknown Contact"}</div>
                    <div className="text-xs text-gray-400">{ex.contactEmail}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-400">{new Date(ex.createdAt).toLocaleString()}</span>
                  <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium",
                    ex.status === "completed" ? "bg-green-100 text-green-700" :
                    ex.status === "pending" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                  )}>{ex.status}</span>
                  <ChevronRight className={cn("w-3.5 h-3.5 text-gray-400 transition-transform", expanded.has(ex.id) && "rotate-90")} />
                </div>
              </button>
              {expanded.has(ex.id) && (
                <div className="border-t border-gray-100 px-4 py-3 space-y-2 bg-gray-50">
                  {(ex.completedResults ?? []).length === 0 ? (
                    <p className="text-xs text-gray-400">No step results recorded.</p>
                  ) : (ex.completedResults ?? []).map((r, i) => (
                    <div key={i} title={r.error ?? r.note ?? ""}
                      className={cn("flex items-start gap-2 p-2 rounded-lg border text-xs cursor-default",
                        r.ok ? "bg-white border-gray-200" : "bg-red-50 border-red-200"
                      )}>
                      {r.ok
                        ? <CheckCircle2 className="w-3.5 h-3.5 text-green-500 mt-0.5 shrink-0" />
                        : <AlertCircle className="w-3.5 h-3.5 text-red-500 mt-0.5 shrink-0" />}
                      <div className="flex-1 min-w-0">
                        <span className="font-medium text-gray-800">{labelForType(r.type)}</span>
                        {!r.ok && r.error && (
                          <span className="ml-2 text-red-600 font-medium">&mdash; {r.error}</span>
                        )}
                        {r.ok && r.note && (
                          <span className="ml-2 text-gray-400">&mdash; {r.note}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FlowSettingsTab({ flow, onUpdate }: { flow: FlowMeta; onUpdate: (name: string) => void }) {
  const [name, setName] = useState(flow.name);
  return (
    <div className="p-6 space-y-6">
      <div>
        <h3 className="font-semibold text-gray-900">Workflow Settings</h3>
        <p className="text-sm text-gray-400 mt-0.5">General settings for this flow</p>
      </div>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label className="text-sm font-medium">Flow Name</Label>
          <div className="flex gap-2">
            <Input value={name} onChange={e => setName(e.target.value)} className="h-9" />
            <Button onClick={() => onUpdate(name)} size="sm">Save</Button>
          </div>
        </div>
        <div className="rounded-xl border border-gray-200 p-4 space-y-4">
          <h4 className="font-medium text-sm text-gray-800">Enrollment Settings</h4>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-gray-700">Allow Re-enrollment</div>
              <div className="text-xs text-gray-400">Let a contact enter this flow multiple times</div>
            </div>
            <Switch />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-gray-700">Stop on Manual Action</div>
              <div className="text-xs text-gray-400">Pause flow when a manual reply is received</div>
            </div>
            <Switch defaultChecked />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Builder ─────────────────────────────────────────────────────────────

let nodeIdCounter = 1;
function newId() { return `n${Date.now()}_${nodeIdCounter++}`; }

// ─── Layout constants ─────────────────────────────────────────────────────────
const TRIGGER_Y = 80;
const TRIGGER_X_START = 160;
const TRIGGER_SPACING = 290;
const ACTION_X = 185;
const ACTION_START_Y = 280;
const ACTION_SPACING = 160;
const BRANCH_SPREAD_X = 240; // horizontal gap between if/else branches

interface Branch { id: string; name: string; conditions: Condition[]; logic: "AND" | "OR"; isElse?: boolean; }

const DEFAULT_BRANCHES: Branch[] = [
  { id: "b1", name: "Branch 1", conditions: [{ field: "tags", operator: "contains", value: "" }], logic: "AND" },
  { id: "else", name: "Else", conditions: [], logic: "AND", isElse: true },
];

// Build the canvas nodes/edges for an if/else node's branches
function buildBranchNodes(
  ifElseId: string,
  ifElsePos: { x: number; y: number },
  branches: Branch[],
  openActions: () => void
): { nodes: Node[]; edges: Edge[] } {
  const count = branches.length;
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  branches.forEach((b, i) => {
    const bx = ifElsePos.x + (i - (count - 1) / 2) * BRANCH_SPREAD_X;
    const bhId = `bh|${ifElseId}|${b.id}`;
    const baId = `ba|${ifElseId}|${b.id}`;
    const beId = `be|${ifElseId}|${b.id}`;
    const bhY = ifElsePos.y + ACTION_SPACING;
    const baY = bhY + ACTION_SPACING;
    const beY = baY + ACTION_SPACING;

    nodes.push({
      id: bhId, type: "branchHeaderNode",
      position: { x: bx - 40, y: bhY },
      data: { name: b.name, isElse: b.isElse },
    });
    nodes.push({
      id: baId, type: "addActionNode",
      position: { x: bx - 28, y: baY },
      data: { onAdd: openActions },
    });
    nodes.push({
      id: beId, type: "endNode",
      position: { x: bx - 10, y: beY },
      data: {},
    });
    edges.push({ id: `e-${ifElseId}-${bhId}`, source: ifElseId, target: bhId });
    edges.push({ id: `e-${bhId}-${baId}`, source: bhId, target: baId, style: { stroke: "#d1d5db" } });
    edges.push({ id: `e-${baId}-${beId}`, source: baId, target: beId, style: { stroke: "#d1d5db" } });
  });
  return { nodes, edges };
}

interface Props { accountId: number; flowId: number; }

export function AccountFlowBuilder({ accountId, flowId }: Props) {
  const { toast } = useToast();
  const [flow, setFlow] = useState<FlowMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<"builder" | "history" | "logs" | "settings">("builder");
  const [rightPanel, setRightPanel] = useState<"triggers" | "actions" | "inspector" | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeBranchAddId, setActiveBranchAddId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState("");

  // React Flow state
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [rfInstance, setRfInstance] = useState<any>(null);

  const onConnect = useCallback((conn: Connection) => setEdges(eds => addEdge(conn, eds)), [setEdges]);

  // Stable ref for deleteNode so closures in node data never go stale
  const deleteNodeRef = useRef<(id: string) => void>(() => {});

  function autoFit() { setTimeout(() => rfInstance?.fitView({ padding: 0.4, duration: 300 }), 80); }

  // Load flow and steps
  useEffect(() => {
    Promise.all([
      apiFetch<FlowMeta[]>(`/accounts/${accountId}/flows`).then(fs => fs.find(f => f.id === flowId) ?? null),
      apiFetch<Array<{ id: number; type: string; configJson: string; stepOrder: number }>>(`/flows/${flowId}/steps`),
    ]).then(([flowData, stepsData]) => {
      if (flowData) { setFlow(flowData); setNameValue(flowData.name); }
      if (stepsData.length === 0) {
        // Empty flow: AddTrigger → AddAction → END in a vertical stack
        setNodes([
          {
            id: "add-trigger",
            type: "addTriggerNode",
            position: { x: TRIGGER_X_START, y: TRIGGER_Y },
            data: { onAdd: () => setRightPanel("triggers") },
          },
          {
            id: "add-action",
            type: "addActionNode",
            position: { x: ACTION_X, y: ACTION_START_Y },
            data: { onAdd: () => setRightPanel("actions") },
          },
          {
            id: "end",
            type: "endNode",
            position: { x: ACTION_X + 30, y: ACTION_START_Y + ACTION_SPACING },
            data: {},
          },
        ]);
        setEdges([
          { id: "e-add-trigger-add-action", source: "add-trigger", target: "add-action", style: { stroke: "#d1d5db" } },
          { id: "e-add-action-end", source: "add-action", target: "end", style: { stroke: "#d1d5db" } },
        ]);
        setLoading(false);
        return;
      }

      // ── Reconstruct graph from steps ──
      const regularSteps = stepsData.filter(s => s.type !== "_graph_meta");
      const triggerSteps = regularSteps.filter(s => s.type.startsWith("trigger_")).sort((a, b) => a.stepOrder - b.stepOrder);
      const actionSteps  = regularSteps.filter(s => !s.type.startsWith("trigger_")).sort((a, b) => a.stepOrder - b.stepOrder);

      const builtNodes: Node[] = [];
      const builtEdges: Edge[] = [];

      const openActions = () => setRightPanel("actions");

      // ── Triggers in a row ──
      triggerSteps.forEach((s, i) => {
        let cfg: StepConfig = {};
        try { cfg = JSON.parse(s.configJson); } catch {}
        const nodeId = cfg._nodeId ?? `n${s.id}`;
        builtNodes.push({
          id: nodeId,
          type: "flowNode",
          position: { x: TRIGGER_X_START + i * TRIGGER_SPACING, y: TRIGGER_Y },
          data: {
            stepType: s.type,
            label: cfg._label ?? getDefaultLabel(s.type),
            config: cfg,
            category: "trigger",
            onSelect: (id: string) => { setSelectedNodeId(id); setRightPanel("inspector"); },
            onDelete: (id: string) => deleteNodeRef.current(id),
          } as unknown as Record<string, unknown>,
        });
      });

      // AddTriggerNode at end of trigger row
      const addTrigX = TRIGGER_X_START + triggerSteps.length * TRIGGER_SPACING;
      builtNodes.push({
        id: "add-trigger",
        type: "addTriggerNode",
        position: { x: addTrigX, y: TRIGGER_Y },
        data: { onAdd: () => setRightPanel("triggers") },
      });

      // ── Actions in a column — detect if/else and reconstruct branches ──
      // Track y-offset as we lay out the column; if/else takes 4 × ACTION_SPACING slots
      let colY = ACTION_START_Y;
      let hasIfElse = false;
      const actionNodeIds: string[] = [];

      actionSteps.forEach((s) => {
        let cfg: StepConfig = {};
        try { cfg = JSON.parse(s.configJson); } catch {}
        const nodeId = cfg._nodeId ?? `n${s.id}`;
        const pos = { x: ACTION_X, y: colY };

        builtNodes.push({
          id: nodeId,
          type: "flowNode",
          position: pos,
          data: {
            stepType: s.type,
            label: cfg._label ?? getDefaultLabel(s.type),
            config: cfg,
            category: getCategoryForType(s.type),
            onSelect: (id: string) => { setSelectedNodeId(id); setRightPanel("inspector"); },
            onDelete: (id: string) => deleteNodeRef.current(id),
          } as unknown as Record<string, unknown>,
        });
        actionNodeIds.push(nodeId);

        if (s.type === "action_if_else") {
          hasIfElse = true;
          const branches: Branch[] = (cfg.branches as Branch[]) ?? DEFAULT_BRANCHES;
          const { nodes: bns, edges: bes } = buildBranchNodes(nodeId, pos, branches, openActions);
          builtNodes.push(...bns);
          builtEdges.push(...bes);
          // If/else takes 4 slots: node + bh + ba + be
          colY += ACTION_SPACING * 4;
        } else {
          colY += ACTION_SPACING;
        }
      });

      // AddActionNode and END — only when there is no if/else (if/else has its own ba|/be| nodes)
      if (!hasIfElse) {
        builtNodes.push({
          id: "add-action",
          type: "addActionNode",
          position: { x: ACTION_X, y: colY },
          data: { onAdd: openActions },
        });
        builtNodes.push({
          id: "end",
          type: "endNode",
          position: { x: ACTION_X + 30, y: colY + ACTION_SPACING },
          data: {},
        });
        builtEdges.push({ id: "e-add-action-end", source: "add-action", target: "end", style: { stroke: "#d1d5db" } });
      }

      // ── Build trigger → action chain edges ──
      const triggerNodeIds = triggerSteps.map(s => {
        let cfg: StepConfig = {};
        try { cfg = JSON.parse(s.configJson); } catch {}
        return cfg._nodeId ?? `n${s.id}`;
      });

      const firstTargetId = actionNodeIds.length > 0 ? actionNodeIds[0] : (hasIfElse ? undefined : "add-action");

      // Triggers → first action (or add-action)
      if (firstTargetId) {
        triggerNodeIds.forEach(tid => {
          builtEdges.push({ id: `e-${tid}-first`, source: tid, target: firstTargetId });
        });
        if (triggerNodeIds.length === 0) {
          builtEdges.push({ id: "e-add-trigger-first", source: "add-trigger", target: firstTargetId, style: { stroke: "#d1d5db" } });
        }
      } else if (triggerNodeIds.length === 0) {
        builtEdges.push({ id: "e-add-trigger-add-action", source: "add-trigger", target: "add-action", style: { stroke: "#d1d5db" } });
      }

      // Action chain (skip edges that are already handled by buildBranchNodes)
      for (let i = 0; i < actionNodeIds.length - 1; i++) {
        const cur = actionNodeIds[i];
        const next = actionNodeIds[i + 1];
        // Don't add a main chain edge after an if/else (branches handle it)
        const curStep = actionSteps.find(s => {
          let c: StepConfig = {}; try { c = JSON.parse(s.configJson); } catch {}
          return (c._nodeId ?? `n${s.id}`) === cur;
        });
        if (curStep?.type !== "action_if_else") {
          builtEdges.push({ id: `e-${cur}-${next}`, source: cur, target: next });
        }
      }

      // Last action → add-action (only if last action is not if/else)
      if (actionNodeIds.length > 0 && !hasIfElse) {
        const lastId = actionNodeIds[actionNodeIds.length - 1];
        builtEdges.push({ id: `e-last-add-action`, source: lastId, target: "add-action" });
      }

      setNodes(builtNodes);
      setEdges(builtEdges);
    }).catch(() => {}).finally(() => setLoading(false));
  }, [flowId, accountId]);

  // Update onSelect handler in nodes when rightPanel/selectedNode changes
  useEffect(() => {
    setNodes(nds => nds.map(n => ({
      ...n,
      data: {
        ...n.data,
        onSelect: (id: string) => { setSelectedNodeId(id); setRightPanel("inspector"); },
      } as unknown as Record<string, unknown>,
    })));
  }, []);

  function addTrigger(type: string) {
    // The new trigger node takes the position of the current add-trigger placeholder
    const addTrigNode = nodes.find(n => n.id === "add-trigger");
    const newPos = addTrigNode?.position ?? { x: TRIGGER_X_START, y: TRIGGER_Y };
    const id = newId();

    // Shift add-trigger one slot to the right
    const newAddTrigPos = { x: newPos.x + TRIGGER_SPACING, y: TRIGGER_Y };

    // The first real action or add-action node that triggers should connect to
    const firstRealAction = nodes.find(
      n => n.type === "flowNode" && getCategoryForType((n.data as unknown as FlowNodeData).stepType) !== "trigger"
    );
    const addActNode = nodes.find(n => n.id === "add-action");
    const targetId = firstRealAction?.id ?? addActNode?.id;

    const existingTriggers = nodes.filter(
      n => n.type === "flowNode" && getCategoryForType((n.data as unknown as FlowNodeData).stepType) === "trigger"
    );

    setNodes(prev => [
      ...prev.map(n => n.id === "add-trigger" ? { ...n, position: newAddTrigPos } : n),
      {
        id,
        type: "flowNode",
        position: newPos,
        data: {
          stepType: type,
          label: getDefaultLabel(type),
          config: {},
          category: getCategoryForType(type),
          onSelect: (nid: string) => { setSelectedNodeId(nid); setRightPanel("inspector"); },
          onDelete: (nid: string) => deleteNodeRef.current(nid),
        } as unknown as Record<string, unknown>,
      },
    ]);

    setEdges(eds => {
      let next = [...eds];
      // If this is the first real trigger, remove the add-trigger → target placeholder edge
      if (existingTriggers.length === 0 && targetId) {
        next = next.filter(e => !(e.source === "add-trigger" && e.target === targetId));
      }
      if (targetId) {
        next.push({ id: `e-${id}-${targetId}`, source: id, target: targetId });
      }
      return next;
    });

    setRightPanel(null);
    setTimeout(() => { setSelectedNodeId(id); setRightPanel("inspector"); }, 50);
  }

  // addAction is called either from main add-action node OR a branch add-action node
  // branchAddId is set when clicking a branch add-action (ba|ifElseId|branchId)
  function addAction(type: string, branchAddId?: string) {
    const id = newId();

    // ── Branch add-action click ──────────────────────────────────────────────
    if (branchAddId) {
      const baNode = nodes.find(n => n.id === branchAddId);
      const beId = branchAddId.replace("ba|", "be|");
      const beNode = nodes.find(n => n.id === beId);
      if (!baNode) return;
      const newPos = baNode.position;
      const newBaPos = { x: newPos.x, y: newPos.y + ACTION_SPACING };
      const newBePos = { x: beNode?.position.x ?? newPos.x, y: newPos.y + ACTION_SPACING * 2 };

      setNodes(prev => [
        ...prev
          .filter(n => n.id !== beId)
          .map(n => n.id === branchAddId ? { ...n, position: newBaPos } : n),
        {
          id, type: "flowNode", position: newPos,
          data: {
            stepType: type, label: getDefaultLabel(type), config: {},
            category: getCategoryForType(type),
            onSelect: (nid: string) => { setSelectedNodeId(nid); setRightPanel("inspector"); },
            onDelete: (nid: string) => deleteNodeRef.current(nid),
          } as unknown as Record<string, unknown>,
        },
        { id: beId, type: "endNode", position: newBePos, data: {} },
      ]);
      setEdges(eds => {
        const incomingToBa = eds.filter(e => e.target === branchAddId);
        const rest = eds.filter(e => e.target !== branchAddId);
        return [
          ...rest,
          ...incomingToBa.map(e => ({ ...e, id: `${e.id}-r`, target: id })),
          { id: `e-${id}-${branchAddId}`, source: id, target: branchAddId },
        ];
      });
      setRightPanel(null);
      setTimeout(() => { setSelectedNodeId(id); setRightPanel("inspector"); }, 50);
      return;
    }

    // ── Main add-action click ────────────────────────────────────────────────
    const addActNode = nodes.find(n => n.id === "add-action");
    const endNode = nodes.find(n => n.id === "end");
    const newPos = addActNode?.position ?? { x: ACTION_X, y: ACTION_START_Y };

    // If/Else: replace add-action+end with branch layout
    if (type === "action_if_else") {
      const branches = [...DEFAULT_BRANCHES];
      const ifElseNode: Node = {
        id, type: "flowNode", position: newPos,
        data: {
          stepType: type, label: getDefaultLabel(type),
          config: { branches },
          category: getCategoryForType(type),
          onSelect: (nid: string) => { setSelectedNodeId(nid); setRightPanel("inspector"); },
          onDelete: (nid: string) => deleteNodeRef.current(nid),
        } as unknown as Record<string, unknown>,
      };
      const { nodes: branchNodes, edges: branchEdges } = buildBranchNodes(
        id, newPos, branches, () => setRightPanel("actions")
      );

      setNodes(prev => [
        ...prev.filter(n => n.id !== "add-action" && n.id !== "end"),
        ifElseNode,
        ...branchNodes,
      ]);
      setEdges(eds => {
        const incomingToAddAction = eds.filter(e => e.target === "add-action");
        const rest = eds.filter(e => e.target !== "add-action" && e.source !== "add-action");
        return [
          ...rest,
          ...incomingToAddAction.map(e => ({ ...e, id: `${e.id}-r`, target: id })),
          ...branchEdges,
        ];
      });
      setRightPanel(null);
      setTimeout(() => { setSelectedNodeId(id); setRightPanel("inspector"); }, 50);
      return;
    }

    // ── Regular action ───────────────────────────────────────────────────────
    const newAddActPos = { x: newPos.x, y: newPos.y + ACTION_SPACING };
    const newEndPos = { x: endNode?.position.x ?? newPos.x, y: newPos.y + ACTION_SPACING * 2 };

    setNodes(prev => [
      ...prev
        .filter(n => n.id !== "end")
        .map(n => n.id === "add-action" ? { ...n, position: newAddActPos } : n),
      {
        id, type: "flowNode", position: newPos,
        data: {
          stepType: type, label: getDefaultLabel(type), config: {},
          category: getCategoryForType(type),
          onSelect: (nid: string) => { setSelectedNodeId(nid); setRightPanel("inspector"); },
          onDelete: (nid: string) => deleteNodeRef.current(nid),
        } as unknown as Record<string, unknown>,
      },
      { id: "end", type: "endNode", position: newEndPos, data: {} },
    ]);
    setEdges(eds => {
      const incomingToAddAction = eds.filter(e => e.target === "add-action");
      const rest = eds.filter(e => e.target !== "add-action");
      return [
        ...rest,
        ...incomingToAddAction.map(e => ({ ...e, id: `${e.id}-r`, target: id })),
        { id: `e-${id}-add-action`, source: id, target: "add-action" },
      ];
    });
    setRightPanel(null);
    setTimeout(() => { setSelectedNodeId(id); setRightPanel("inspector"); }, 50);
  }

  function updateNodeData(nodeId: string, partial: Partial<FlowNodeData>) {
    setNodes(nds => nds.map(n => {
      if (n.id !== nodeId) return n;
      return { ...n, data: { ...n.data, ...partial as any } };
    }));
  }

  function deleteNode(nodeId: string) {
    const node = nodes.find(n => n.id === nodeId);
    if (!node) { setRightPanel(null); setSelectedNodeId(null); return; }
    const nd = node.data as unknown as FlowNodeData;
    const deletedY = node.position.y;

    // Trigger deletion: remove node, rewire edges, reposition remaining triggers + add-trigger
    if (nd?.category === "trigger") {
      setNodes(nds => {
        const remaining = nds.filter(n => n.id !== nodeId);
        // Collect remaining trigger nodes and reposition them in a row
        const triggerNodes = remaining.filter(n => n.type === "flowNode" && getCategoryForType((n.data as unknown as FlowNodeData).stepType) === "trigger");
        return remaining.map(n => {
          const trigIdx = triggerNodes.indexOf(n);
          if (trigIdx >= 0) {
            return { ...n, position: { x: TRIGGER_X_START + trigIdx * TRIGGER_SPACING, y: TRIGGER_Y } };
          }
          if (n.id === "add-trigger") {
            return { ...n, position: { x: TRIGGER_X_START + triggerNodes.length * TRIGGER_SPACING, y: TRIGGER_Y } };
          }
          return n;
        });
      });
      setEdges(eds => eds.filter(e => e.source !== nodeId && e.target !== nodeId));
      setRightPanel(null);
      setSelectedNodeId(null);
      return;
    }

    // If/Else: also remove all branch nodes and restore add-action + end
    if (nd?.stepType === "action_if_else") {
      const branchPrefix = `bh|${nodeId}|`;
      const baPrefix = `ba|${nodeId}|`;
      const bePrefix = `be|${nodeId}|`;
      const isBranchNode = (n: Node) =>
        n.id.startsWith(branchPrefix) || n.id.startsWith(baPrefix) || n.id.startsWith(bePrefix);

      const newAddActPos = { x: ACTION_X, y: deletedY };
      const newEndPos = { x: ACTION_X + 30, y: deletedY + ACTION_SPACING };

      // Incoming edges to If/Else (the things that should now connect to add-action)
      const incomingEdges = edges.filter(e => e.target === nodeId);

      setNodes(nds => [
        ...nds.filter(n => n.id !== nodeId && !isBranchNode(n)),
        { id: "add-action", type: "addActionNode", position: newAddActPos, data: { onAdd: () => setRightPanel("actions") } },
        { id: "end", type: "endNode", position: newEndPos, data: {} },
      ]);
      setEdges(eds => [
        ...eds.filter(e => e.source !== nodeId && e.target !== nodeId && !isBranchNode({ id: e.source } as Node) && !isBranchNode({ id: e.target } as Node)),
        ...incomingEdges.map(e => ({ ...e, id: `${e.id}-r`, target: "add-action" })),
        { id: "e-add-action-end", source: "add-action", target: "end", style: { stroke: "#d1d5db" } },
      ]);
      setRightPanel(null);
      setSelectedNodeId(null);
      return;
    }

    // Regular node: rewire and shift column up
    const incomingEdges = edges.filter(e => e.target === nodeId);
    const outgoingEdges = edges.filter(e => e.source === nodeId);
    const rewiredEdges: Edge[] = [];
    for (const ie of incomingEdges) {
      for (const oe of outgoingEdges) {
        rewiredEdges.push({ id: `e-${ie.source}-${oe.target}`, source: ie.source, target: oe.target, style: oe.style });
      }
    }

    setNodes(nds => nds
      .filter(n => n.id !== nodeId)
      .map(n => Math.abs(n.position.x - node.position.x) < 150 && n.position.y > deletedY
        ? { ...n, position: { ...n.position, y: n.position.y - ACTION_SPACING } }
        : n
      )
    );
    setEdges(eds => [
      ...eds.filter(e => e.source !== nodeId && e.target !== nodeId),
      ...rewiredEdges,
    ]);
    setRightPanel(null);
    setSelectedNodeId(null);
  }

  deleteNodeRef.current = deleteNode;

  async function handleSave() {
    setSaving(true);
    try {
      const allNodes = nodes.filter(n => n.type === "flowNode" && n.id !== "end");
      const steps = allNodes.map((n, i) => {
        const nd = n.data as unknown as FlowNodeData;
        return {
          type: nd.stepType,
          config: { ...nd.config, _nodeId: n.id, _posX: n.position.x, _posY: n.position.y, _label: nd.label },
          stepOrder: i,
        };
      });
      // Add meta step for edges
      steps.push({
        type: "_graph_meta",
        config: { _edges: edges } as any,
        stepOrder: steps.length,
      });

      await apiFetch(`/flows/${flowId}/steps`, {
        method: "POST",
        body: JSON.stringify(steps),
      });

      if (nameValue && flow && nameValue !== flow.name) {
        const updated = await apiFetch<FlowMeta>(`/flows/${flowId}`, {
          method: "PATCH",
          body: JSON.stringify({ name: nameValue }),
        });
        setFlow(updated);
      }

      toast({ title: "Flow saved", description: "Your flow has been saved." });
    } catch (e: any) {
      toast({ title: "Error saving flow", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle() {
    if (!flow) return;
    try {
      const updated = await apiFetch<FlowMeta>(`/flows/${flowId}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !flow.isActive }),
      });
      setFlow(updated);
      toast({ title: updated.isActive ? "Flow published" : "Flow paused" });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  }

  async function handleNameSave(name: string) {
    setNameValue(name);
    try {
      const updated = await apiFetch<FlowMeta>(`/flows/${flowId}`, {
        method: "PATCH",
        body: JSON.stringify({ name }),
      });
      setFlow(updated);
      toast({ title: "Flow renamed" });
    } catch {}
  }

  const selectedNode = nodes.find(n => n.id === selectedNodeId);
  const selectedNodeData = selectedNode?.data as unknown as FlowNodeData | undefined;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }

  const TABS = [
    { id: "builder", label: "Builder", icon: <Zap className="w-3.5 h-3.5" /> },
    { id: "history", label: "Enrollment History", icon: <History className="w-3.5 h-3.5" /> },
    { id: "logs", label: "Execution Logs", icon: <Activity className="w-3.5 h-3.5" /> },
    { id: "settings", label: "Settings", icon: <Settings className="w-3.5 h-3.5" /> },
  ] as const;

  return (
    <div className="h-screen flex flex-col bg-gray-50 overflow-hidden">
      {/* ── Top Bar ── */}
      <div className="h-14 flex items-center justify-between px-4 border-b border-gray-200 bg-white shrink-0 shadow-sm z-20">
        <div className="flex items-center gap-3">
          <Link href={`/accounts/${accountId}/flows`}>
            <Button variant="ghost" size="sm" className="gap-1.5 h-8">
              <ArrowLeft className="h-4 w-4" /> Flows
            </Button>
          </Link>
          <div className="w-px h-5 bg-gray-200" />
          {editingName ? (
            <Input
              className="h-7 text-sm font-semibold w-52"
              value={nameValue}
              onChange={e => setNameValue(e.target.value)}
              onBlur={() => { setEditingName(false); handleNameSave(nameValue); }}
              onKeyDown={e => { if (e.key === "Enter") { setEditingName(false); handleNameSave(nameValue); } }}
              autoFocus
            />
          ) : (
            <button onClick={() => setEditingName(true)} className="text-sm font-semibold text-gray-800 hover:text-blue-600 flex items-center gap-1.5 transition-colors">
              {nameValue || flow?.name || "Untitled Flow"}
              <PenLine className="h-3 w-3 text-gray-400" />
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all",
                activeTab === tab.id
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              )}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" className="h-8 gap-1.5 border-blue-200 text-blue-700 hover:bg-blue-50">
            <Play className="h-3.5 w-3.5" />
            Test Workflow
          </Button>
          <div className="flex items-center gap-2 px-3 border-l border-gray-200">
            <span className={cn(
              "text-[11px] font-semibold px-2.5 py-0.5 rounded-full",
              flow?.isActive
                ? "bg-emerald-100 text-emerald-700"
                : "bg-gray-100 text-gray-500"
            )}>
              {flow?.isActive ? "Published" : "Draft"}
            </span>
            <Switch checked={flow?.isActive ?? false} onCheckedChange={handleToggle} />
          </div>
          <Button size="sm" onClick={handleSave} disabled={saving} className="h-8 gap-1.5">
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save
          </Button>
        </div>
      </div>

      {/* ── Content ── */}
      {activeTab !== "builder" ? (
        <div className="flex-1 overflow-y-auto">
          {activeTab === "history" && <EnrollmentHistoryTab flowId={flowId} />}
          {activeTab === "logs" && <ExecutionLogsTab flowId={flowId} />}
          {activeTab === "settings" && flow && <FlowSettingsTab flow={flow} onUpdate={handleNameSave} />}
        </div>
      ) : (
        <div className="flex flex-1 min-h-0">
          {/* ── Left Sidebar Icons (GHL-style) ── */}
          <div className="w-12 border-r border-gray-200 bg-white flex flex-col items-center py-3 gap-1 shrink-0 z-10">
            {[
              { icon: <FileText className="w-4 h-4" />, label: "Workflow Notes" },
              { icon: <AlertCircle className="w-4 h-4" />, label: "Errors" },
              { icon: <BarChart2 className="w-4 h-4" />, label: "Stats Views" },
              { icon: <Clipboard className="w-4 h-4" />, label: "Sticky Notes" },
              { icon: <History className="w-4 h-4" />, label: "Version History" },
            ].map((item, i) => (
              <button
                key={i}
                title={item.label}
                className="w-9 h-9 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                onClick={() => toast({ title: item.label, description: "Coming soon" })}
              >
                {item.icon}
              </button>
            ))}
          </div>

          {/* ── Flow Canvas ── */}
          <div className="flex-1 relative">
            <ReactFlow
              nodes={nodes}
              edges={edges.map(e => ({ type: "smoothstep", ...e }))}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              nodeTypes={nodeTypes}
              onInit={setRfInstance}
              nodesDraggable={false}
              nodesConnectable={false}
              onNodeClick={(_e, node) => {
                if (node.type === "flowNode") {
                  setSelectedNodeId(node.id);
                  setRightPanel("inspector");
                }
                if (node.type === "addTriggerNode") {
                  setRightPanel("triggers");
                  setSelectedNodeId(null);
                }
                if (node.type === "addActionNode") {
                  // branch add-action nodes have id starting with "ba|"
                  if (node.id.startsWith("ba|")) {
                    setActiveBranchAddId(node.id);
                  } else {
                    setActiveBranchAddId(null);
                  }
                  setRightPanel("actions");
                  setSelectedNodeId(null);
                }
              }}
              onPaneClick={() => { setRightPanel(null); setSelectedNodeId(null); }}
              fitView
              fitViewOptions={{ padding: 0.4 }}
              deleteKeyCode={null}
              defaultEdgeOptions={{ type: "smoothstep", style: { stroke: "#cbd5e1", strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color: "#cbd5e1", width: 18, height: 18 } }}
              className="bg-[#f8f9fb]"
            >
              <Background variant={BackgroundVariant.Dots} gap={20} size={1.5} color="#d1d5db" />
              <Controls className="bg-white border border-gray-200 shadow-sm rounded-xl overflow-hidden !bottom-6 !left-6" showInteractive={false} />
              <MiniMap
                className="bg-white border border-gray-200 shadow-sm rounded-xl !bottom-6 !right-6"
                nodeColor={(n) => {
                  const cat = (n.data as unknown as FlowNodeData)?.category;
                  return cat === "trigger" ? "#fbbf24" : cat === "messaging" ? "#3b82f6" : cat === "contact" ? "#8b5cf6" : "#10b981";
                }}
                maskColor="rgba(248,249,251,0.7)"
              />
            </ReactFlow>
          </div>

          {/* ── Right Panel ── */}
          {rightPanel && (
            <div className="w-[340px] border-l border-gray-100 bg-white flex flex-col shrink-0 shadow-xl z-10">
              {rightPanel === "triggers" && (
                <StepPicker
                  title="Add Trigger"
                  items={TRIGGERS}
                  onSelect={addTrigger}
                  onClose={() => setRightPanel(null)}
                />
              )}
              {rightPanel === "actions" && (
                <StepPicker
                  title="Add Action"
                  items={ACTIONS.map(a => ({ ...a, category: a.category.charAt(0).toUpperCase() + a.category.slice(1) }))}
                  onSelect={(type) => {
                    addAction(type, activeBranchAddId ?? undefined);
                    setActiveBranchAddId(null);
                  }}
                  onClose={() => { setRightPanel(null); setActiveBranchAddId(null); }}
                />
              )}
              {rightPanel === "inspector" && selectedNode && selectedNodeData && (
                <NodeInspector
                  nodeId={selectedNode.id}
                  data={selectedNodeData}
                  onChange={updateNodeData}
                  onDelete={deleteNode}
                  onClose={() => { setRightPanel(null); setSelectedNodeId(null); }}
                  accountId={accountId}
                  flowId={flowId}
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
