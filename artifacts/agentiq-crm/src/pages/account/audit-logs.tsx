import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useToast } from "@/hooks/use-toast";
import {
  Download, ChevronLeft, ChevronRight, Eye, Search, X, Shield,
  Users, MessageSquare, KanbanSquare, Calendar, ClipboardList,
  Workflow, SlidersHorizontal, Tag, Settings, Hash, Info,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────

type ActionType = "Created" | "Updated" | "Deleted" | "Published" | "Archived";

interface AuditLogEntry {
  id: number;
  user: string;
  userInitials: string;
  userColor: string;
  module: string;
  action: ActionType;
  description: string;
  timestamp: Date;
  details: { label: string; before?: string; after?: string; value?: string }[];
}

// ─── Constants ────────────────────────────────────────────────────────────────

const ACTION_STYLE: Record<ActionType, { label: string; bg: string; text: string; border: string; dot: string }> = {
  Created:   { label: "Created",   bg: "bg-emerald-50",  text: "text-emerald-700",  border: "border-emerald-200", dot: "bg-emerald-500" },
  Updated:   { label: "Updated",   bg: "bg-blue-50",     text: "text-blue-700",     border: "border-blue-200",    dot: "bg-blue-500" },
  Deleted:   { label: "Deleted",   bg: "bg-red-50",      text: "text-red-700",      border: "border-red-200",     dot: "bg-red-500" },
  Published: { label: "Published", bg: "bg-violet-50",   text: "text-violet-700",   border: "border-violet-200",  dot: "bg-violet-500" },
  Archived:  { label: "Archived",  bg: "bg-gray-100",    text: "text-gray-600",     border: "border-gray-300",    dot: "bg-gray-400" },
};

const MODULE_ICONS: Record<string, React.ReactNode> = {
  Contacts:      <Users className="w-3.5 h-3.5" />,
  Conversations: <MessageSquare className="w-3.5 h-3.5" />,
  Pipeline:      <KanbanSquare className="w-3.5 h-3.5" />,
  Calendar:      <Calendar className="w-3.5 h-3.5" />,
  Forms:         <ClipboardList className="w-3.5 h-3.5" />,
  Flows:         <Workflow className="w-3.5 h-3.5" />,
  "Custom Fields": <SlidersHorizontal className="w-3.5 h-3.5" />,
  "Custom Values": <Hash className="w-3.5 h-3.5" />,
  Tags:          <Tag className="w-3.5 h-3.5" />,
  Users:         <Users className="w-3.5 h-3.5" />,
  Settings:      <Settings className="w-3.5 h-3.5" />,
  Integrations:  <Shield className="w-3.5 h-3.5" />,
};

const USER_COLORS: Record<string, string> = {
  "Alex Morgan":  "bg-blue-500",
  "Jordan Lee":   "bg-violet-500",
  "Sam Rivera":   "bg-emerald-500",
  "Casey Kim":    "bg-amber-500",
};

function initials(name: string) { return name.split(" ").map(n => n[0]).join(""); }
function userColor(name: string) { return USER_COLORS[name] ?? "bg-gray-500"; }

function formatTs(d: Date) {
  return d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}
function formatTsShort(d: Date) {
  const now = new Date();
  const diff = (now.getTime() - d.getTime()) / 1000;
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)}d ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function ts(daysAgo: number, hour = 10, min = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, min, 0, 0);
  return d;
}

// ─── Seed Data ────────────────────────────────────────────────────────────────

const SEED_LOGS: AuditLogEntry[] = [
  {
    id: 1, user: "Alex Morgan", userInitials: "AM", userColor: "bg-blue-500",
    module: "Contacts", action: "Created", timestamp: ts(0, 9, 14),
    description: "Created contact: Marcus Bell",
    details: [
      { label: "Name",   value: "Marcus Bell" },
      { label: "Email",  value: "marcus.bell@example.com" },
      { label: "Phone",  value: "(713) 555-0142" },
      { label: "Source", value: "Website form" },
    ],
  },
  {
    id: 2, user: "Jordan Lee", userInitials: "JL", userColor: "bg-violet-500",
    module: "Pipeline", action: "Updated", timestamp: ts(0, 8, 52),
    description: "Moved deal: AC Install — Johnson to 'Proposal Sent'",
    details: [
      { label: "Deal",   value: "AC Install — Johnson" },
      { label: "Stage",  before: "Contacted", after: "Proposal Sent" },
      { label: "Value",  value: "$4,200" },
    ],
  },
  {
    id: 3, user: "Alex Morgan", userInitials: "AM", userColor: "bg-blue-500",
    module: "Flows", action: "Published", timestamp: ts(0, 8, 30),
    description: "Published flow: HVAC Summer Campaign",
    details: [
      { label: "Flow",    value: "HVAC Summer Campaign" },
      { label: "Trigger", value: "Contact Created" },
      { label: "Steps",   value: "5 actions" },
      { label: "Status",  before: "Draft", after: "Published" },
    ],
  },
  {
    id: 4, user: "Sam Rivera", userInitials: "SR", userColor: "bg-emerald-500",
    module: "Users", action: "Updated", timestamp: ts(1, 14, 45),
    description: "Updated permissions for Casey Kim",
    details: [
      { label: "User",   value: "Casey Kim" },
      { label: "Module", value: "Flows" },
      { label: "Access", before: "None", after: "View only" },
    ],
  },
  {
    id: 5, user: "Jordan Lee", userInitials: "JL", userColor: "bg-violet-500",
    module: "Contacts", action: "Updated", timestamp: ts(1, 11, 20),
    description: "Updated contact: Sarah Nguyen — email changed",
    details: [
      { label: "Contact", value: "Sarah Nguyen" },
      { label: "Field",   value: "Email" },
      { label: "Before",  value: "sarah@oldmail.com" },
      { label: "After",   value: "sarah.nguyen@company.com" },
    ],
  },
  {
    id: 6, user: "Alex Morgan", userInitials: "AM", userColor: "bg-blue-500",
    module: "Custom Fields", action: "Created", timestamp: ts(1, 9, 5),
    description: "Created custom field: Property Size (sqft)",
    details: [
      { label: "Field Name", value: "Property Size (sqft)" },
      { label: "Type",       value: "Number" },
      { label: "Object",     value: "Contact" },
      { label: "Folder",     value: "Service Details" },
    ],
  },
  {
    id: 7, user: "Casey Kim", userInitials: "CK", userColor: "bg-amber-500",
    module: "Calendar", action: "Created", timestamp: ts(2, 16, 0),
    description: "Booked appointment: HVAC Inspection — R. Torres",
    details: [
      { label: "Contact",    value: "R. Torres" },
      { label: "Date/Time",  value: "Apr 10, 2025 at 2:00 PM" },
      { label: "Calendar",   value: "HVAC Inspections" },
      { label: "Duration",   value: "45 minutes" },
    ],
  },
  {
    id: 8, user: "Jordan Lee", userInitials: "JL", userColor: "bg-violet-500",
    module: "Forms", action: "Updated", timestamp: ts(2, 13, 15),
    description: "Updated form: Service Request — added HVAC type field",
    details: [
      { label: "Form",   value: "Service Request" },
      { label: "Change", value: "Added dropdown: HVAC Service Type" },
    ],
  },
  {
    id: 9, user: "Alex Morgan", userInitials: "AM", userColor: "bg-blue-500",
    module: "Tags", action: "Created", timestamp: ts(3, 10, 0),
    description: "Created tag: Appointment Booked",
    details: [
      { label: "Tag",   value: "Appointment Booked" },
      { label: "Color", value: "Cyan" },
    ],
  },
  {
    id: 10, user: "Sam Rivera", userInitials: "SR", userColor: "bg-emerald-500",
    module: "Settings", action: "Updated", timestamp: ts(3, 9, 30),
    description: "Updated business profile: phone number changed",
    details: [
      { label: "Section", value: "Business Profile" },
      { label: "Field",   value: "Phone" },
      { label: "Before",  value: "(713) 555-0100" },
      { label: "After",   value: "(713) 555-0199" },
    ],
  },
  {
    id: 11, user: "Jordan Lee", userInitials: "JL", userColor: "bg-violet-500",
    module: "Contacts", action: "Deleted", timestamp: ts(4, 15, 22),
    description: "Deleted contact: Old Lead #1042 (duplicate)",
    details: [
      { label: "Contact", value: "Old Lead #1042" },
      { label: "Reason",  value: "Duplicate entry" },
      { label: "Email",   value: "oldlead1042@test.com" },
    ],
  },
  {
    id: 12, user: "Alex Morgan", userInitials: "AM", userColor: "bg-blue-500",
    module: "Integrations", action: "Created", timestamp: ts(5, 11, 0),
    description: "Created private integration: Zapier Connector",
    details: [
      { label: "Name",    value: "Zapier Connector" },
      { label: "Scopes",  value: "contacts.readonly, contacts.write, conversations.readonly" },
      { label: "Token",   value: "pi_****...****" },
    ],
  },
  {
    id: 13, user: "Casey Kim", userInitials: "CK", userColor: "bg-amber-500",
    module: "Pipeline", action: "Deleted", timestamp: ts(6, 14, 5),
    description: "Deleted pipeline stage: 'On Hold' from HVAC Pipeline",
    details: [
      { label: "Pipeline", value: "HVAC Pipeline" },
      { label: "Stage",    value: "On Hold" },
      { label: "Deals",    value: "0 active deals affected" },
    ],
  },
  {
    id: 14, user: "Sam Rivera", userInitials: "SR", userColor: "bg-emerald-500",
    module: "Flows", action: "Archived", timestamp: ts(7, 9, 0),
    description: "Archived flow: Winter Promo 2024",
    details: [
      { label: "Flow",   value: "Winter Promo 2024" },
      { label: "Status", before: "Published", after: "Archived" },
      { label: "Enrollments", value: "148 total" },
    ],
  },
];

const ALL_MODULES  = [...new Set(SEED_LOGS.map(l => l.module))].sort();
const ALL_USERS    = [...new Set(SEED_LOGS.map(l => l.user))].sort();
const ALL_ACTIONS  = ["Created", "Updated", "Deleted", "Published", "Archived"];

type TimeRange = "today" | "7d" | "30d" | "60d";
function inRange(d: Date, range: TimeRange): boolean {
  const days = { today: 1, "7d": 7, "30d": 30, "60d": 60 }[range];
  return (Date.now() - d.getTime()) / 86400000 < days;
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function AccountAuditLogs({ accountId: _accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [search, setSearch]         = useState("");
  const [moduleFilter, setModule]   = useState("all");
  const [actionFilter, setAction]   = useState("all");
  const [userFilter, setUser]       = useState("all");
  const [timeRange, setTimeRange]   = useState<TimeRange>("30d");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selected, setSelected]     = useState<AuditLogEntry | null>(null);

  // ── Filtered list ─────────────────────────────────────────────────────────

  const filtered = SEED_LOGS.filter(l => {
    if (!inRange(l.timestamp, timeRange))          return false;
    if (moduleFilter !== "all" && l.module !== moduleFilter) return false;
    if (actionFilter !== "all" && l.action !== actionFilter) return false;
    if (userFilter   !== "all" && l.user   !== userFilter)   return false;
    if (search && !l.description.toLowerCase().includes(search.toLowerCase()) && !l.module.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  // ── Keyboard navigation ───────────────────────────────────────────────────

  const navigate = useCallback((dir: 1 | -1) => {
    if (!selected) return;
    const idx = filtered.findIndex(l => l.id === selected.id);
    const next = filtered[idx + dir];
    if (next) setSelected(next);
  }, [selected, filtered]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!drawerOpen) return;
      if (e.key === "ArrowRight") { e.preventDefault(); navigate(1); }
      if (e.key === "ArrowLeft")  { e.preventDefault(); navigate(-1); }
      if (e.key === "Escape")     setDrawerOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen, navigate]);

  function openEntry(log: AuditLogEntry) { setSelected(log); setDrawerOpen(true); }

  // ── Export CSV ────────────────────────────────────────────────────────────

  function handleExport() {
    const rows = [
      ["Timestamp", "User", "Module", "Action", "Description"].join(","),
      ...filtered.map(l => [
        formatTs(l.timestamp), l.user, l.module, l.action, `"${l.description}"`
      ].join(",")),
    ].join("\n");
    const blob = new Blob([rows], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `audit-logs-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Export started", description: `${filtered.length} entries exported to CSV.` });
  }

  function clearFilters() {
    setSearch(""); setModule("all"); setAction("all"); setUser("all"); setTimeRange("30d");
  }

  const hasFilters = search || moduleFilter !== "all" || actionFilter !== "all" || userFilter !== "all" || timeRange !== "30d";
  const selectedIdx = selected ? filtered.findIndex(l => l.id === selected.id) : -1;

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-1">
        <span>Settings</span>
        <ChevronRight className="w-3 h-3" />
        <span className="text-gray-700 font-medium">Audit Logs</span>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Audit Logs</h1>
          <p className="text-sm text-gray-500 mt-0.5">Track every change made in your account — who did what and when.</p>
        </div>
        <Button variant="outline" onClick={handleExport} className="gap-2 h-9">
          <Download className="w-4 h-4" /> Export CSV
        </Button>
      </div>

      {/* Info bar */}
      <div className="flex items-start gap-3 bg-blue-50 border border-blue-100 rounded-xl px-4 py-3">
        <Info className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
        <p className="text-xs text-blue-700 leading-relaxed">
          Logs are retained for <span className="font-semibold">60 days</span>. Click any row to open the detail drawer. Use <kbd className="bg-blue-100 px-1 py-0.5 rounded font-mono text-[10px]">←</kbd> <kbd className="bg-blue-100 px-1 py-0.5 rounded font-mono text-[10px]">→</kbd> to navigate between entries while the drawer is open.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input className="pl-9 h-9 w-56 text-sm" placeholder="Search logs..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>

        <Select value={timeRange} onValueChange={v => setTimeRange(v as TimeRange)}>
          <SelectTrigger className="h-9 w-36 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="60d">Last 60 days</SelectItem>
          </SelectContent>
        </Select>

        <Select value={moduleFilter} onValueChange={setModule}>
          <SelectTrigger className="h-9 w-40 text-sm"><SelectValue placeholder="All Modules" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Modules</SelectItem>
            {ALL_MODULES.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={actionFilter} onValueChange={setAction}>
          <SelectTrigger className="h-9 w-36 text-sm"><SelectValue placeholder="All Actions" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Actions</SelectItem>
            {ALL_ACTIONS.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={userFilter} onValueChange={setUser}>
          <SelectTrigger className="h-9 w-40 text-sm"><SelectValue placeholder="All Users" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Users</SelectItem>
            {ALL_USERS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
          </SelectContent>
        </Select>

        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="h-9 gap-1.5 text-gray-500 hover:text-gray-800">
            <X className="w-3.5 h-3.5" /> Clear filters
          </Button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
        {/* Column header */}
        <div className="flex items-center px-5 py-2.5 bg-gray-50 border-b border-gray-100 text-[11px] font-bold uppercase tracking-wider text-gray-500">
          <div className="w-24">Action</div>
          <div className="flex-1">Description</div>
          <div className="w-32 hidden md:block">Module</div>
          <div className="w-32 hidden lg:block">User</div>
          <div className="w-36 text-right hidden md:block">Time</div>
          <div className="w-8" />
        </div>

        {/* Rows */}
        <div className="divide-y divide-gray-50">
          {filtered.map(log => {
            const s = ACTION_STYLE[log.action];
            const isActive = selected?.id === log.id && drawerOpen;
            return (
              <div
                key={log.id}
                onClick={() => openEntry(log)}
                className={cn(
                  "flex items-center px-5 py-3.5 cursor-pointer transition-colors group",
                  isActive ? "bg-blue-50 border-l-2 border-blue-500" : "hover:bg-gray-50/80"
                )}
              >
                {/* Action badge */}
                <div className="w-24 shrink-0">
                  <span className={cn("text-[11px] font-bold px-2 py-0.5 rounded-full border", s.bg, s.text, s.border)}>
                    {log.action}
                  </span>
                </div>

                {/* Description */}
                <div className="flex-1 min-w-0 pr-3">
                  <div className="text-sm font-medium text-gray-800 truncate">{log.description}</div>
                  <div className="text-[11px] text-gray-400 mt-0.5 md:hidden">{log.module} · {log.user} · {formatTsShort(log.timestamp)}</div>
                </div>

                {/* Module */}
                <div className="w-32 hidden md:flex items-center gap-1.5 text-xs text-gray-500 shrink-0">
                  <span className="text-gray-400">{MODULE_ICONS[log.module]}</span>
                  {log.module}
                </div>

                {/* User */}
                <div className="w-32 hidden lg:flex items-center gap-2 shrink-0">
                  <div className={cn("w-6 h-6 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0", log.userColor)}>
                    {log.userInitials}
                  </div>
                  <span className="text-xs text-gray-600 truncate">{log.user.split(" ")[0]}</span>
                </div>

                {/* Timestamp */}
                <div className="w-36 text-right text-[11px] text-gray-400 hidden md:block shrink-0">
                  {formatTsShort(log.timestamp)}
                </div>

                {/* Eye icon */}
                <div className="w-8 flex justify-end shrink-0">
                  <Eye className="w-3.5 h-3.5 text-gray-300 group-hover:text-gray-500 transition-colors" />
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="py-16 text-center">
              <Shield className="w-10 h-10 mx-auto mb-3 text-gray-200" />
              <p className="text-sm font-medium text-gray-500">No audit logs match your filters</p>
              <Button variant="outline" size="sm" onClick={clearFilters} className="mt-3 gap-1.5">
                <X className="w-3.5 h-3.5" /> Clear filters
              </Button>
            </div>
          )}
        </div>

        {/* Footer */}
        {filtered.length > 0 && (
          <div className="px-5 py-2.5 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
            <span className="text-[11px] text-gray-400">{filtered.length} entr{filtered.length === 1 ? "y" : "ies"} shown</span>
            <span className="text-[11px] text-gray-400">Retained for 60 days</span>
          </div>
        )}
      </div>

      {/* ── Detail Drawer ── */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="right" className="w-full sm:w-[420px] flex flex-col p-0">
          <SheetHeader className="px-5 pt-5 pb-4 border-b border-gray-100 shrink-0">
            <div className="flex items-center justify-between">
              <SheetTitle className="text-sm font-bold text-gray-900">Activity Detail</SheetTitle>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => navigate(-1)}
                  disabled={selectedIdx <= 0}
                  className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  title="Previous (←)"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {selectedIdx >= 0 && (
                  <span className="text-[11px] text-gray-400 px-1">{selectedIdx + 1}/{filtered.length}</span>
                )}
                <button
                  onClick={() => navigate(1)}
                  disabled={selectedIdx >= filtered.length - 1}
                  className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  title="Next (→)"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            <p className="text-[11px] text-gray-400 mt-0.5">Use ← → arrow keys to navigate entries</p>
          </SheetHeader>

          {selected && (
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
              {/* Action + module */}
              <div className="flex items-center gap-2 flex-wrap">
                {(() => {
                  const s = ACTION_STYLE[selected.action];
                  return (
                    <span className={cn("text-[11px] font-bold px-2.5 py-1 rounded-full border", s.bg, s.text, s.border)}>
                      {selected.action}
                    </span>
                  );
                })()}
                <div className="flex items-center gap-1.5 text-xs text-gray-500 bg-gray-100 px-2.5 py-1 rounded-full">
                  {MODULE_ICONS[selected.module]}
                  <span>{selected.module}</span>
                </div>
              </div>

              {/* Description */}
              <p className="text-sm font-semibold text-gray-900 leading-snug">{selected.description}</p>

              {/* Meta */}
              <div className="flex items-center gap-3 py-3 border-y border-gray-100">
                <div className={cn("w-8 h-8 rounded-full text-xs font-bold text-white flex items-center justify-center shrink-0", selected.userColor)}>
                  {selected.userInitials}
                </div>
                <div>
                  <div className="text-sm font-semibold text-gray-800">{selected.user}</div>
                  <div className="text-[11px] text-gray-400">{formatTs(selected.timestamp)}</div>
                </div>
              </div>

              {/* Detail fields */}
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">Change Details</div>
                <div className="bg-gray-50 border border-gray-100 rounded-xl overflow-hidden divide-y divide-gray-100">
                  {selected.details.map(d => (
                    <div key={d.label} className="px-4 py-3">
                      <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide mb-1">{d.label}</div>
                      {d.value ? (
                        <div className="text-sm font-medium text-gray-800">{d.value}</div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono bg-red-50 text-red-600 border border-red-100 px-2 py-0.5 rounded line-through">{d.before}</span>
                          <ChevronRight className="w-3 h-3 text-gray-400 shrink-0" />
                          <span className="text-xs font-mono bg-emerald-50 text-emerald-700 border border-emerald-100 px-2 py-0.5 rounded">{d.after}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
