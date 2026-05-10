import { useState, useEffect, useCallback, useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  CalendarDays, Link2, Plus, Trash2, Users, User, Clock,
  CheckCircle2, AlertCircle, RefreshCw, ChevronLeft,
  Loader2, Settings, Bell, Copy, X, Calendar, Globe,
  RotateCcw, Zap, AlignLeft, Share2, ExternalLink, Code,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CalendarRecord {
  id: number;
  name: string;
  slug?: string;
  type: "personal" | "round_robin";
  description?: string;
  color: string;
  slotDuration: number;
  teamMembers: string[];
  settings: Record<string, any>;
  isActive: boolean;
}

interface CalendarConnection {
  id: number;
  accountId: number;
  provider: string;
  email: string;
  displayName?: string;
  status: string;
  syncedAt?: string;
  settings: Record<string, any>;
}

type TimeSlot = { start: string; end: string };
type DaySchedule = { enabled: boolean; slots: TimeSlot[] };
type WeeklyAvailability = Record<string, DaySchedule>;
interface DateSpecificEntry { id: string; dates: string[]; slots: TimeSlot[]; unavailable: boolean; }

// ─── Constants ────────────────────────────────────────────────────────────────

const DAYS = [
  { key: "monday", label: "Monday", short: "Mon" },
  { key: "tuesday", label: "Tuesday", short: "Tue" },
  { key: "wednesday", label: "Wednesday", short: "Wed" },
  { key: "thursday", label: "Thursday", short: "Thu" },
  { key: "friday", label: "Friday", short: "Fri" },
  { key: "saturday", label: "Saturday", short: "Sat" },
  { key: "sunday", label: "Sunday", short: "Sun" },
];

const DEFAULT_AVAILABILITY: WeeklyAvailability = {
  monday:    { enabled: true,  slots: [{ start: "09:00", end: "17:00" }] },
  tuesday:   { enabled: true,  slots: [{ start: "09:00", end: "17:00" }] },
  wednesday: { enabled: true,  slots: [{ start: "09:00", end: "17:00" }] },
  thursday:  { enabled: true,  slots: [{ start: "09:00", end: "17:00" }] },
  friday:    { enabled: true,  slots: [{ start: "09:00", end: "17:00" }] },
  saturday:  { enabled: false, slots: [{ start: "09:00", end: "13:00" }] },
  sunday:    { enabled: false, slots: [{ start: "09:00", end: "13:00" }] },
};

const CALENDAR_COLORS = [
  "#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6",
  "#EC4899", "#06B6D4", "#84CC16", "#F97316", "#6366F1",
];

const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2);
  const m = i % 2 === 0 ? "00" : "30";
  const ampm = h < 12 ? "AM" : "PM";
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return { value: `${String(h).padStart(2, "0")}:${m}`, label: `${h12}:${m} ${ampm}` };
});

const PROVIDERS = [
  { id: "google",   label: "Google Calendar", icon: "G",  color: "#4285F4", bg: "#EAF0FB" },
  { id: "outlook",  label: "Outlook",         icon: "O",  color: "#0078D4", bg: "#E5F1FB" },
  { id: "icloud",   label: "iCloud Calendar", icon: "iC", color: "#555555", bg: "#F2F2F2" },
  { id: "calendly", label: "Calendly",         icon: "Ca", color: "#00A2FF", bg: "#E5F7FF" },
];

// ─── API ──────────────────────────────────────────────────────────────────────

async function apiFetch<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, { headers: { "Content-Type": "application/json" }, ...opts });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// ─── TimeSlotRow ──────────────────────────────────────────────────────────────

function TimeSlotRow({ slot, onChangeStart, onChangeEnd, onRemove, showRemove }: {
  slot: TimeSlot; onChangeStart: (v: string) => void; onChangeEnd: (v: string) => void;
  onRemove: () => void; showRemove: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <Select value={slot.start} onValueChange={onChangeStart}>
        <SelectTrigger className="h-8 w-[110px] text-xs"><SelectValue /></SelectTrigger>
        <SelectContent className="max-h-60">
          {TIME_OPTIONS.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
        </SelectContent>
      </Select>
      <span className="text-gray-400 text-xs">–</span>
      <Select value={slot.end} onValueChange={onChangeEnd}>
        <SelectTrigger className="h-8 w-[110px] text-xs"><SelectValue /></SelectTrigger>
        <SelectContent className="max-h-60">
          {TIME_OPTIONS.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
        </SelectContent>
      </Select>
      {showRemove && (
        <button onClick={onRemove} className="w-6 h-6 flex items-center justify-center rounded text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

// ─── WeeklyHoursEditor ────────────────────────────────────────────────────────

function WeeklyHoursEditor({ availability, onChange }: {
  availability: WeeklyAvailability; onChange: (a: WeeklyAvailability) => void;
}) {
  const update = (day: string, patch: Partial<DaySchedule>) =>
    onChange({ ...availability, [day]: { ...availability[day], ...patch } });

  const updateSlot = (day: string, idx: number, field: "start" | "end", val: string) => {
    const slots = [...(availability[day]?.slots || [])];
    slots[idx] = { ...slots[idx], [field]: val };
    update(day, { slots });
  };

  const addSlot = (day: string) => {
    const slots = [...(availability[day]?.slots || [])];
    const last = slots[slots.length - 1];
    slots.push({ start: last?.end || "09:00", end: "18:00" });
    update(day, { slots });
  };

  const removeSlot = (day: string, idx: number) =>
    update(day, { slots: (availability[day]?.slots || []).filter((_, i) => i !== idx) });

  const copyToAll = (sourceDay: string) => {
    const source = availability[sourceDay];
    if (!source) return;
    const updated = { ...availability };
    DAYS.forEach(({ key }) => { if (key !== sourceDay && updated[key]?.enabled) updated[key] = { ...updated[key], slots: [...source.slots] }; });
    onChange(updated);
  };

  return (
    <div className="space-y-1.5">
      {DAYS.map(({ key, label }) => {
        const day = availability[key] || { enabled: false, slots: [{ start: "09:00", end: "17:00" }] };
        return (
          <div key={key} className={`rounded-lg border px-4 py-3 transition-colors ${day.enabled ? "border-gray-200 bg-white" : "border-gray-100 bg-gray-50"}`}>
            <div className="flex items-start gap-4">
              <div className="flex items-center gap-3 pt-0.5 w-36 shrink-0">
                <Switch
                  checked={day.enabled}
                  onCheckedChange={v => update(key, { enabled: v })}
                />
                <span className={`text-sm font-medium ${day.enabled ? "text-gray-800" : "text-gray-400"}`}>{label}</span>
              </div>
              {day.enabled ? (
                <div className="flex-1 space-y-1.5">
                  {(day.slots || []).map((slot, idx) => (
                    <TimeSlotRow
                      key={idx}
                      slot={slot}
                      onChangeStart={v => updateSlot(key, idx, "start", v)}
                      onChangeEnd={v => updateSlot(key, idx, "end", v)}
                      onRemove={() => removeSlot(key, idx)}
                      showRemove={(day.slots || []).length > 1}
                    />
                  ))}
                  <div className="flex items-center gap-2 mt-1">
                    <button onClick={() => addSlot(key)} className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium">
                      <Plus className="w-3 h-3" /> Add hours
                    </button>
                    <span className="text-gray-200">|</span>
                    <button onClick={() => copyToAll(key)} className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600">
                      <Copy className="w-3 h-3" /> Copy to all
                    </button>
                  </div>
                </div>
              ) : (
                <span className="text-xs text-gray-400 pt-1">Unavailable</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── DateSpecificHoursEditor ──────────────────────────────────────────────────

function DateSpecificHoursEditor({ entries, onChange }: {
  entries: DateSpecificEntry[];
  onChange: (entries: DateSpecificEntry[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [newDate, setNewDate] = useState("");
  const [newSlots, setNewSlots] = useState<TimeSlot[]>([{ start: "09:00", end: "17:00" }]);
  const [newUnavailable, setNewUnavailable] = useState(false);

  const addEntry = () => {
    if (!newDate) return;
    onChange([...entries, { id: crypto.randomUUID(), dates: [newDate], slots: newUnavailable ? [] : newSlots, unavailable: newUnavailable }]);
    setAdding(false);
    setNewDate("");
    setNewSlots([{ start: "09:00", end: "17:00" }]);
    setNewUnavailable(false);
  };

  const removeEntry = (id: string) => onChange(entries.filter(e => e.id !== id));

  const updateEntrySlot = (id: string, idx: number, field: "start" | "end", val: string) => {
    onChange(entries.map(e => {
      if (e.id !== id) return e;
      const slots = [...e.slots];
      slots[idx] = { ...slots[idx], [field]: val };
      return { ...e, slots };
    }));
  };

  const formatDate = (d: string) => {
    try { return new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
    catch { return d; }
  };

  return (
    <div className="space-y-3">
      {entries.length === 0 && !adding && (
        <div className="text-center py-8 border border-dashed border-gray-200 rounded-lg">
          <CalendarDays className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p className="text-sm text-gray-500">No date-specific hours</p>
          <p className="text-xs text-gray-400 mt-0.5">Override your weekly schedule for specific dates</p>
        </div>
      )}

      {entries.map(entry => (
        <div key={entry.id} className="border border-gray-200 rounded-lg px-4 py-3 bg-white">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm font-medium text-gray-800">
                  {entry.dates.map(formatDate).join(", ")}
                </span>
                {entry.unavailable && <Badge variant="outline" className="text-[10px] text-red-600 border-red-200 bg-red-50 px-1.5 py-0">Unavailable</Badge>}
              </div>
              {!entry.unavailable && entry.slots.map((slot, idx) => (
                <div key={idx} className="flex items-center gap-2 mt-1">
                  <TimeSlotRow
                    slot={slot}
                    onChangeStart={v => updateEntrySlot(entry.id, idx, "start", v)}
                    onChangeEnd={v => updateEntrySlot(entry.id, idx, "end", v)}
                    onRemove={() => onChange(entries.map(e => e.id !== entry.id ? e : { ...e, slots: e.slots.filter((_, i) => i !== idx) }))}
                    showRemove={entry.slots.length > 1}
                  />
                </div>
              ))}
            </div>
            <button onClick={() => removeEntry(entry.id)} className="w-7 h-7 flex items-center justify-center rounded text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors shrink-0 mt-0.5">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}

      {adding ? (
        <div className="border border-blue-200 bg-blue-50/30 rounded-lg px-4 py-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="space-y-1 flex-1">
              <Label className="text-xs text-gray-600">Date</Label>
              <Input type="date" value={newDate} onChange={e => setNewDate(e.target.value)} className="h-8 text-sm w-48" />
            </div>
            <div className="flex items-center gap-2 pt-5">
              <Switch checked={newUnavailable} onCheckedChange={setNewUnavailable} />
              <span className="text-sm text-gray-600">Mark as unavailable</span>
            </div>
          </div>
          {!newUnavailable && (
            <div className="space-y-1.5">
              {newSlots.map((slot, idx) => (
                <TimeSlotRow
                  key={idx}
                  slot={slot}
                  onChangeStart={v => { const s = [...newSlots]; s[idx] = { ...s[idx], start: v }; setNewSlots(s); }}
                  onChangeEnd={v => { const s = [...newSlots]; s[idx] = { ...s[idx], end: v }; setNewSlots(s); }}
                  onRemove={() => setNewSlots(newSlots.filter((_, i) => i !== idx))}
                  showRemove={newSlots.length > 1}
                />
              ))}
              <button onClick={() => setNewSlots([...newSlots, { start: "09:00", end: "17:00" }])} className="flex items-center gap-1 text-xs text-blue-600 font-medium mt-1">
                <Plus className="w-3 h-3" /> Add hours
              </button>
            </div>
          )}
          <div className="flex items-center gap-2 pt-1">
            <Button size="sm" onClick={addEntry} disabled={!newDate} className="h-7 text-xs">Add</Button>
            <Button size="sm" variant="outline" onClick={() => setAdding(false)} className="h-7 text-xs">Cancel</Button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="flex items-center gap-2 text-sm text-blue-600 font-medium hover:text-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" /> Add Date-Specific Hours
        </button>
      )}
    </div>
  );
}

// ─── CalendarEditPanel ────────────────────────────────────────────────────────

type EditTab = "general" | "availability" | "notifications" | "team";

function CalendarEditPanel({ cal, accountId, onBack, onUpdate, onDelete }: {
  cal: CalendarRecord; accountId: number;
  onBack: () => void; onUpdate: (c: CalendarRecord) => void; onDelete: (id: number) => void;
}) {
  const { toast } = useToast();
  const [tab, setTab] = useState<EditTab>("general");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [general, setGeneral] = useState({
    name: cal.name,
    description: cal.description || "",
    color: cal.color,
    slotDuration: cal.slotDuration,
    bookingUrl: cal.settings?.bookingUrl || "",
    minNotice: cal.settings?.minNotice ?? 60,
    maxFutureDays: cal.settings?.maxFutureDays ?? 60,
  });

  const [availability, setAvailability] = useState<WeeklyAvailability>(
    cal.settings?.availability || DEFAULT_AVAILABILITY
  );
  const [dateSpecific, setDateSpecific] = useState<DateSpecificEntry[]>(
    cal.settings?.dateSpecificHours || []
  );
  const [notifications, setNotifications] = useState({
    confirmationEmail: cal.settings?.notifications?.confirmationEmail ?? true,
    reminderEnabled: cal.settings?.notifications?.reminderEnabled ?? true,
    reminderHours: cal.settings?.notifications?.reminderHours ?? 24,
    adminNotify: cal.settings?.notifications?.adminNotify ?? true,
    adminEmail: cal.settings?.notifications?.adminEmail ?? "",
  });
  const [teamMembers, setTeamMembers] = useState<string[]>(cal.teamMembers || []);
  const [newMember, setNewMember] = useState("");

  useEffect(() => {
    setGeneral({ name: cal.name, description: cal.description || "", color: cal.color, slotDuration: cal.slotDuration, bookingUrl: cal.settings?.bookingUrl || "", minNotice: cal.settings?.minNotice ?? 60, maxFutureDays: cal.settings?.maxFutureDays ?? 60 });
    setAvailability(cal.settings?.availability || DEFAULT_AVAILABILITY);
    setDateSpecific(cal.settings?.dateSpecificHours || []);
    setNotifications({ confirmationEmail: cal.settings?.notifications?.confirmationEmail ?? true, reminderEnabled: cal.settings?.notifications?.reminderEnabled ?? true, reminderHours: cal.settings?.notifications?.reminderHours ?? 24, adminNotify: cal.settings?.notifications?.adminNotify ?? true, adminEmail: cal.settings?.notifications?.adminEmail ?? "" });
    setTeamMembers(cal.teamMembers || []);
    setTab("general");
  }, [cal.id]);

  const patch = async (body: Record<string, any>) => {
    setSaving(true);
    try {
      const updated = await apiFetch<CalendarRecord>(`/accounts/${accountId}/calendars/${cal.id}`, {
        method: "PATCH", body: JSON.stringify(body),
      });
      onUpdate(updated);
      toast({ title: "Saved" });
    } catch { toast({ title: "Failed to save", variant: "destructive" }); }
    finally { setSaving(false); }
  };

  const saveGeneral = () => patch({
    name: general.name, description: general.description, color: general.color, slotDuration: general.slotDuration,
    settings: { ...cal.settings, bookingUrl: general.bookingUrl, minNotice: general.minNotice, maxFutureDays: general.maxFutureDays },
  });

  const saveAvailability = () => patch({
    settings: { ...cal.settings, availability, dateSpecificHours: dateSpecific },
  });

  const saveNotifications = () => patch({
    settings: { ...cal.settings, notifications },
  });

  const saveTeam = () => patch({ teamMembers });

  const handleDelete = async () => {
    setSaving(true);
    try {
      await apiFetch(`/accounts/${accountId}/calendars/${cal.id}`, { method: "DELETE" });
      onDelete(cal.id);
      toast({ title: "Calendar deleted" });
      onBack();
    } finally { setSaving(false); }
  };

  const TABS: { id: EditTab; label: string; icon: any }[] = [
    { id: "general", label: "General", icon: Settings },
    { id: "availability", label: "Availability", icon: Clock },
    { id: "notifications", label: "Notifications", icon: Bell },
    ...(cal.type === "round_robin" ? [{ id: "team" as EditTab, label: "Team Members", icon: Users }] : []),
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-6 py-4 border-b border-gray-200 bg-white shrink-0">
        <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors font-medium">
          <ChevronLeft className="w-4 h-4" /> Back
        </button>
        <div className="w-px h-4 bg-gray-200" />
        <div className="flex items-center gap-2.5 flex-1">
          <div className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: cal.color }} />
          <span className="font-semibold text-gray-900">{cal.name}</span>
          <Badge variant="outline" className="text-[10px] ml-1">
            {cal.type === "personal" ? "Personal Booking" : "Round Robin"}
          </Badge>
        </div>
        {!confirmDelete ? (
          <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-600 hover:bg-red-50 text-xs" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="w-3.5 h-3.5 mr-1" /> Delete
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs text-red-600 font-medium">Delete calendar?</span>
            <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={handleDelete} disabled={saving}>Delete</Button>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setConfirmDelete(false)}>Cancel</Button>
          </div>
        )}
      </div>

      <div className="flex flex-1 min-h-0">
        {/* Left nav */}
        <nav className="w-48 shrink-0 border-r border-gray-200 bg-gray-50/50 pt-4 px-2 space-y-0.5">
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left ${tab === t.id ? "bg-blue-50 text-blue-700" : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"}`}
            >
              <t.icon className="w-4 h-4 shrink-0" />
              {t.label}
            </button>
          ))}
        </nav>

        {/* Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-8 py-6">
          {/* GENERAL */}
          {tab === "general" && (
            <div className="max-w-lg space-y-5">
              <div>
                <h3 className="text-base font-semibold text-gray-900">General Settings</h3>
                <p className="text-sm text-gray-500 mt-0.5">Configure how this calendar appears and behaves.</p>
              </div>

              <div className="space-y-1.5">
                <Label>Calendar Name</Label>
                <Input value={general.name} onChange={e => setGeneral(p => ({ ...p, name: e.target.value }))} />
              </div>

              <div className="space-y-1.5">
                <Label>Description <span className="text-gray-400 font-normal">(optional)</span></Label>
                <Input value={general.description} onChange={e => setGeneral(p => ({ ...p, description: e.target.value }))} placeholder="What is this calendar for?" />
              </div>

              <div className="space-y-2">
                <Label>Color</Label>
                <div className="flex gap-2 flex-wrap">
                  {CALENDAR_COLORS.map(c => (
                    <button key={c} onClick={() => setGeneral(p => ({ ...p, color: c }))}
                      className={`w-7 h-7 rounded-full transition-all ${general.color === c ? "ring-2 ring-offset-2 ring-blue-500 scale-110" : "hover:scale-105"}`}
                      style={{ backgroundColor: c }} />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Slot Duration</Label>
                  <Select value={String(general.slotDuration)} onValueChange={v => setGeneral(p => ({ ...p, slotDuration: parseInt(v) }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[15, 30, 45, 60, 90, 120].map(d => <SelectItem key={d} value={String(d)}>{d} min</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Minimum Notice</Label>
                  <Select value={String(general.minNotice)} onValueChange={v => setGeneral(p => ({ ...p, minNotice: parseInt(v) }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[0, 30, 60, 120, 240, 480, 1440].map(m => <SelectItem key={m} value={String(m)}>{m === 0 ? "None" : m < 60 ? `${m} min` : `${m / 60}h`}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Bookable Future Days</Label>
                <Select value={String(general.maxFutureDays)} onValueChange={v => setGeneral(p => ({ ...p, maxFutureDays: parseInt(v) }))}>
                  <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[7, 14, 30, 60, 90, 180, 365].map(d => <SelectItem key={d} value={String(d)}>{d} days</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Booking URL Slug</Label>
                <div className="flex items-center gap-0 rounded-lg border border-gray-200 overflow-hidden">
                  <span className="text-sm text-gray-500 bg-gray-50 px-3 py-2 border-r border-gray-200 text-xs shrink-0">agentiq.app/book/</span>
                  <Input className="border-0 rounded-none focus-visible:ring-0 flex-1 text-sm" value={general.bookingUrl} onChange={e => setGeneral(p => ({ ...p, bookingUrl: e.target.value }))} placeholder="your-slug" />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button onClick={saveGeneral} disabled={saving}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null} Save Changes
                </Button>
              </div>
            </div>
          )}

          {/* AVAILABILITY */}
          {tab === "availability" && (
            <div className="max-w-2xl space-y-8">
              <div>
                <h3 className="text-base font-semibold text-gray-900">Availability</h3>
                <p className="text-sm text-gray-500 mt-0.5">Set when you're available for bookings. Date-specific hours override your weekly schedule.</p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h4 className="text-sm font-semibold text-gray-800">Weekly Working Hours</h4>
                    <p className="text-xs text-gray-500 mt-0.5">Your regular recurring availability each week</p>
                  </div>
                </div>
                <WeeklyHoursEditor availability={availability} onChange={setAvailability} />
              </div>

              <div className="border-t border-gray-200 pt-6">
                <div className="mb-3">
                  <h4 className="text-sm font-semibold text-gray-800">Date-Specific Hours</h4>
                  <p className="text-xs text-gray-500 mt-0.5">Override your weekly schedule for specific dates (holidays, special events). These always take precedence.</p>
                </div>
                <DateSpecificHoursEditor entries={dateSpecific} onChange={setDateSpecific} />
              </div>

              <div className="flex justify-end border-t border-gray-100 pt-4">
                <Button onClick={saveAvailability} disabled={saving}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null} Save Availability
                </Button>
              </div>
            </div>
          )}

          {/* NOTIFICATIONS */}
          {tab === "notifications" && (
            <div className="max-w-lg space-y-6">
              <div>
                <h3 className="text-base font-semibold text-gray-900">Notifications</h3>
                <p className="text-sm text-gray-500 mt-0.5">Configure automated emails sent for this calendar.</p>
              </div>

              <div className="space-y-4">
                <div className="flex items-start justify-between p-4 border border-gray-200 rounded-lg bg-white">
                  <div>
                    <p className="text-sm font-medium text-gray-800">Booking Confirmation</p>
                    <p className="text-xs text-gray-500 mt-0.5">Send a confirmation email to the contact after booking</p>
                  </div>
                  <Switch checked={notifications.confirmationEmail} onCheckedChange={v => setNotifications(p => ({ ...p, confirmationEmail: v }))} />
                </div>

                <div className="p-4 border border-gray-200 rounded-lg bg-white space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-800">Appointment Reminder</p>
                      <p className="text-xs text-gray-500 mt-0.5">Send a reminder email before the appointment</p>
                    </div>
                    <Switch checked={notifications.reminderEnabled} onCheckedChange={v => setNotifications(p => ({ ...p, reminderEnabled: v }))} />
                  </div>
                  {notifications.reminderEnabled && (
                    <div className="flex items-center gap-2 pt-1">
                      <span className="text-sm text-gray-600">Send</span>
                      <Select value={String(notifications.reminderHours)} onValueChange={v => setNotifications(p => ({ ...p, reminderHours: parseInt(v) }))}>
                        <SelectTrigger className="w-24 h-8"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {[1, 2, 4, 6, 12, 24, 48, 72].map(h => <SelectItem key={h} value={String(h)}>{h}h</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <span className="text-sm text-gray-600">before the appointment</span>
                    </div>
                  )}
                </div>

                <div className="p-4 border border-gray-200 rounded-lg bg-white space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-800">Admin Notification</p>
                      <p className="text-xs text-gray-500 mt-0.5">Notify an email address when a new booking is made</p>
                    </div>
                    <Switch checked={notifications.adminNotify} onCheckedChange={v => setNotifications(p => ({ ...p, adminNotify: v }))} />
                  </div>
                  {notifications.adminNotify && (
                    <div className="space-y-1">
                      <Label className="text-xs">Notification email</Label>
                      <Input className="h-8 text-sm" value={notifications.adminEmail} onChange={e => setNotifications(p => ({ ...p, adminEmail: e.target.value }))} placeholder="admin@company.com" />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={saveNotifications} disabled={saving}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null} Save Notifications
                </Button>
              </div>
            </div>
          )}

          {/* TEAM */}
          {tab === "team" && (
            <div className="max-w-lg space-y-5">
              <div>
                <h3 className="text-base font-semibold text-gray-900">Team Members</h3>
                <p className="text-sm text-gray-500 mt-0.5">Bookings are distributed evenly across team members in rotation order.</p>
              </div>

              <div className="space-y-2">
                {teamMembers.length === 0 && (
                  <div className="text-center py-8 border border-dashed rounded-lg text-gray-400 text-sm">
                    No team members yet. Add members below.
                  </div>
                )}
                {teamMembers.map((m, idx) => (
                  <div key={idx} className="flex items-center gap-3 px-4 py-3 rounded-lg border border-gray-200 bg-white">
                    <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[11px] font-bold shrink-0">{idx + 1}</div>
                    <span className="flex-1 text-sm text-gray-800">{m}</span>
                    <button onClick={() => setTeamMembers(p => p.filter((_, i) => i !== idx))} className="w-6 h-6 flex items-center justify-center rounded text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <Input
                  placeholder="Name or email address"
                  value={newMember}
                  onChange={e => setNewMember(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && newMember.trim()) { setTeamMembers(p => [...p, newMember.trim()]); setNewMember(""); } }}
                  className="flex-1"
                />
                <Button variant="outline" disabled={!newMember.trim()} onClick={() => { if (newMember.trim()) { setTeamMembers(p => [...p, newMember.trim()]); setNewMember(""); } }}>
                  <Plus className="w-4 h-4 mr-1" /> Add
                </Button>
              </div>

              <div className="flex justify-end pt-2">
                <Button onClick={saveTeam} disabled={saving}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null} Save Team
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── ShareCalendarDialog ───────────────────────────────────────────────────────

function ShareCalendarDialog({ open, onClose, cal, accountId, onSlugUpdated }: {
  open: boolean; onClose: () => void; cal: CalendarRecord; accountId: number; onSlugUpdated: (updated: CalendarRecord) => void;
}) {
  const { toast } = useToast();
  const [slug, setSlug] = useState(cal.slug ?? "");
  const [slugInput, setSlugInput] = useState(cal.slug ?? "");
  const [editingSlug, setEditingSlug] = useState(false);
  const [savingSlug, setSavingSlug] = useState(false);
  const [ensuring, setEnsuring] = useState(false);

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  useEffect(() => {
    setSlug(cal.slug ?? "");
    setSlugInput(cal.slug ?? "");
    setEditingSlug(false);
  }, [cal.id, cal.slug]);

  useEffect(() => {
    if (open && !cal.slug) {
      setEnsuring(true);
      apiFetch<CalendarRecord>(`/accounts/${accountId}/calendars/${cal.id}/ensure-slug`, { method: "POST" })
        .then(updated => { onSlugUpdated(updated); setSlug(updated.slug ?? ""); setSlugInput(updated.slug ?? ""); })
        .catch(() => {})
        .finally(() => setEnsuring(false));
    }
  }, [open, cal.id, cal.slug, accountId]);

  const schedulingLink = slug ? `${origin}/book/${slug}` : "";
  const permanentLink = slug ? `${origin}/book/${slug}?cal=${cal.id}` : "";
  const embedCode = slug ? `<iframe src="${schedulingLink}" width="100%" height="700" frameborder="0"></iframe>` : "";

  const copy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: `${label} copied!` });
  };

  const saveSlug = async () => {
    if (!slugInput.trim()) return;
    setSavingSlug(true);
    try {
      const updated = await apiFetch<CalendarRecord>(`/accounts/${accountId}/calendars/${cal.id}`, {
        method: "PATCH", body: JSON.stringify({ slug: slugInput.trim() }),
      });
      onSlugUpdated(updated);
      setSlug(updated.slug ?? "");
      setSlugInput(updated.slug ?? "");
      setEditingSlug(false);
      toast({ title: "Booking URL updated" });
    } catch { toast({ title: "Failed to update URL", variant: "destructive" }); }
    finally { setSavingSlug(false); }
  };

  return (
    <Sheet open={open} onOpenChange={v => !v && onClose()}>
      <SheetContent className="w-[540px] sm:max-w-none flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <SheetTitle>Share Calendar</SheetTitle>
        </SheetHeader>

        <div className="flex items-center gap-3 py-2 border-b border-gray-100">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: cal.color + "20" }}>
            <div className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: cal.color }} />
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-900">{cal.name}</p>
            <p className="text-xs text-gray-500">{cal.slotDuration} min · {cal.type === "personal" ? "Personal Booking" : "Round Robin"}</p>
          </div>
        </div>

        {ensuring ? (
          <div className="flex items-center justify-center py-8 gap-2 text-gray-400 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" /> Generating booking link…
          </div>
        ) : (
          <Tabs defaultValue="scheduling">
            <TabsList className="w-full">
              <TabsTrigger value="scheduling" className="flex-1">Scheduling link</TabsTrigger>
              <TabsTrigger value="permanent" className="flex-1">Permanent link</TabsTrigger>
              <TabsTrigger value="embed" className="flex-1">Embed code</TabsTrigger>
            </TabsList>

            <TabsContent value="scheduling" className="mt-4 space-y-4">
              <div>
                <p className="text-xs text-gray-500 mb-2">Your public booking page — share this with customers to let them pick a time.</p>
                <div className="flex items-center gap-2">
                  <div className="flex-1 flex items-center gap-1.5 text-sm bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 min-w-0">
                    <span className="text-gray-400 shrink-0 text-xs">{origin}/book/</span>
                    {editingSlug ? (
                      <Input
                        value={slugInput}
                        onChange={e => setSlugInput(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                        className="h-6 px-1 text-sm border-0 border-b border-blue-400 rounded-none bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 min-w-0 flex-1"
                        onKeyDown={e => { if (e.key === "Enter") saveSlug(); if (e.key === "Escape") { setSlugInput(slug); setEditingSlug(false); } }}
                        autoFocus
                      />
                    ) : (
                      <button onClick={() => setEditingSlug(true)} className="text-gray-800 font-medium hover:text-blue-600 truncate">{slug}</button>
                    )}
                  </div>
                  {editingSlug ? (
                    <div className="flex gap-1.5">
                      <Button size="sm" onClick={saveSlug} disabled={savingSlug} className="h-8 text-xs">
                        {savingSlug ? <Loader2 className="w-3 h-3 animate-spin" /> : "Save"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => { setSlugInput(slug); setEditingSlug(false); }} className="h-8 text-xs">Cancel</Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="outline" className="h-8 text-xs gap-1 shrink-0" onClick={() => copy(schedulingLink, "Link")}>
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </Button>
                  )}
                </div>
                <p className="text-[11px] text-gray-400 mt-1.5">Click the slug to edit. The scheduling link updates automatically when the slug changes.</p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => window.open(schedulingLink, "_blank")}>
                  <ExternalLink className="w-3.5 h-3.5" /> Preview booking page
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="permanent" className="mt-4 space-y-3">
              <p className="text-xs text-gray-500">Ideal for funnels, website redirects, or ads — the permanent link remains constant, unaffected by slug changes.</p>
              <div className="flex items-center gap-2">
                <Input readOnly value={permanentLink} className="text-xs font-mono bg-gray-50 flex-1" />
                <Button size="sm" variant="outline" className="gap-1 shrink-0 text-xs" onClick={() => copy(permanentLink, "Permanent link")}>
                  <Copy className="w-3.5 h-3.5" /> Copy
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="embed" className="mt-4 space-y-3">
              <p className="text-xs text-gray-500">Paste this snippet into your website to embed the booking calendar inline.</p>
              <div className="relative">
                <pre className="text-[11px] bg-gray-900 text-gray-100 rounded-xl p-4 overflow-x-auto whitespace-pre-wrap break-all leading-relaxed">{embedCode}</pre>
                <Button size="sm" variant="outline" className="absolute top-2 right-2 gap-1 text-xs bg-white" onClick={() => copy(embedCode, "Embed code")}>
                  <Copy className="w-3.5 h-3.5" /> Copy
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        )}

        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Close</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── ConnectCalendarDialog ────────────────────────────────────────────────────

function ConnectCalendarDialog({ open, onClose, onSaved, accountId }: {
  open: boolean; onClose: () => void; onSaved: () => void; accountId: number;
}) {
  const { toast } = useToast();
  const [connecting, setConnecting] = useState<string | null>(null);
  const [oauthStatus, setOauthStatus] = useState<{ google: boolean; microsoft: boolean }>({ google: false, microsoft: false });

  useEffect(() => {
    Promise.all([
      apiFetch<{ configured: boolean }>("/oauth/google-calendar/status"),
      apiFetch<{ configured: boolean }>("/oauth/microsoft-calendar/status"),
    ]).then(([g, m]) => setOauthStatus({ google: g.configured, microsoft: m.configured })).catch(() => {});
  }, []);

  const openOAuthPopup = (provider: "google" | "outlook") => {
    const endpoint = provider === "google" ? "google-calendar" : "microsoft-calendar";
    const url = `/api/oauth/${endpoint}/start?accountId=${accountId}`;
    const popup = window.open(url, `${provider}_oauth`, "width=520,height=640,scrollbars=yes,resizable=yes");
    if (!popup) { toast({ title: "Popup blocked. Please allow popups for this site.", variant: "destructive" }); return; }
    setConnecting(provider);

    const handler = async (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      const data = ev.data as { type?: string; provider?: string; sid?: string; accountId?: string };
      if (data.type !== "oauth-callback") return;
      if (data.provider !== `${provider === "google" ? "google" : "microsoft"}-calendar`) return;
      window.removeEventListener("message", handler);
      popup.close();

      if (!data.sid) { setConnecting(null); toast({ title: "Authorization failed", variant: "destructive" }); return; }

      try {
        const session = await apiFetch<{ pages?: Array<{ id: string; name: string; accessToken: string }>; error?: string; accountId?: string }>(
          `/oauth/session/${data.sid}`
        );
        if (session.error) { toast({ title: session.error, variant: "destructive" }); setConnecting(null); return; }
        const page = session.pages?.[0];
        if (!page) { toast({ title: "No account returned", variant: "destructive" }); setConnecting(null); return; }

        const accId = parseInt(data.accountId ?? session.accountId ?? "");
        const saveEndpoint = provider === "google" ? "/oauth/google-calendar/save" : "/oauth/microsoft-calendar/save";
        await apiFetch(saveEndpoint, {
          method: "POST",
          body: JSON.stringify({ accountId: accId, accessToken: page.accessToken }),
        });
        toast({ title: `${provider === "google" ? "Google Calendar" : "Outlook"} connected successfully` });
        onSaved();
        onClose();
      } catch (e: any) {
        toast({ title: e.message || "Failed to save connection", variant: "destructive" });
      } finally {
        setConnecting(null);
      }
    };

    window.addEventListener("message", handler);
    const pollClosed = setInterval(() => {
      if (popup.closed) { clearInterval(pollClosed); window.removeEventListener("message", handler); setConnecting(null); }
    }, 500);
  };

  const handleClose = () => { if (!connecting) onClose(); };

  return (
    <Sheet open={open} onOpenChange={v => !v && handleClose()}>
      <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <SheetTitle>Connect Calendar</SheetTitle>
        </SheetHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          {PROVIDERS.map(p => {
            const isOAuth = p.id === "google" || p.id === "outlook";
            const isConfigured = p.id === "google" ? oauthStatus.google : p.id === "outlook" ? oauthStatus.microsoft : false;
            const isConnecting = connecting === p.id;
            return (
              <button
                key={p.id}
                onClick={() => {
                  if (p.id === "google" || p.id === "outlook") openOAuthPopup(p.id);
                  else toast({ title: `${p.label} integration coming soon` });
                }}
                disabled={!!connecting}
                className="relative flex flex-col items-center gap-2.5 p-4 border border-gray-200 rounded-xl hover:border-blue-300 hover:bg-blue-50/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm" style={{ backgroundColor: p.bg, color: p.color }}>
                  {isConnecting ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: p.color }} /> : p.icon}
                </div>
                <span className="text-sm font-medium text-gray-800">{p.label}</span>
                {isOAuth && !isConfigured && (
                  <span className="absolute top-1.5 right-1.5 text-[9px] bg-amber-100 text-amber-700 border border-amber-200 rounded px-1">
                    Setup needed
                  </span>
                )}
                {(!isOAuth) && (
                  <span className="absolute top-1.5 right-1.5 text-[9px] bg-gray-100 text-gray-500 border border-gray-200 rounded px-1">
                    Coming soon
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={handleClose} disabled={!!connecting}>Cancel</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── ConnectionsTab ───────────────────────────────────────────────────────────

function ConnectionsTab({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [connections, setConnections] = useState<CalendarConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [showConnect, setShowConnect] = useState(false);
  const [syncing, setSyncing] = useState<number | null>(null);
  const [disconnecting, setDisconnecting] = useState<number | null>(null);

  const load = useCallback(async () => {
    try { setConnections(await apiFetch<CalendarConnection[]>(`/accounts/${accountId}/calendar-connections`)); }
    catch { toast({ title: "Failed to load connections", variant: "destructive" }); }
    finally { setLoading(false); }
  }, [accountId]);

  useEffect(() => { load(); }, [load]);

  const handleSync = async (id: number) => {
    setSyncing(id);
    try {
      await apiFetch(`/accounts/${accountId}/calendar-connections/${id}/sync`, { method: "POST" });
      await load();
      toast({ title: "Synced successfully" });
    } catch { toast({ title: "Sync failed", variant: "destructive" }); }
    finally { setSyncing(null); }
  };

  const handleDisconnect = async (id: number) => {
    setDisconnecting(id);
    try {
      await apiFetch(`/accounts/${accountId}/calendar-connections/${id}`, { method: "DELETE" });
      setConnections(p => p.filter(c => c.id !== id));
      toast({ title: "Disconnected" });
    } catch { toast({ title: "Failed to disconnect", variant: "destructive" }); }
    finally { setDisconnecting(null); }
  };

  const toggleSyncType = async (conn: CalendarConnection, twoWay: boolean) => {
    try {
      const updated = await apiFetch<CalendarConnection>(`/accounts/${accountId}/calendar-connections/${conn.id}`, {
        method: "PATCH", body: JSON.stringify({ settings: { ...conn.settings, twoWaySync: twoWay } }),
      });
      setConnections(p => p.map(c => c.id === updated.id ? updated : c));
    } catch { toast({ title: "Failed to update sync", variant: "destructive" }); }
  };

  const providerConf = (p: string) => PROVIDERS.find(pr => pr.id === p) || PROVIDERS[0];

  if (loading) return <div className="flex items-center justify-center py-20 text-gray-400 text-sm">Loading…</div>;

  return (
    <div className="space-y-8">
      {/* Connected Calendars */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-gray-900">Connected Calendars</h3>
            <p className="text-sm text-gray-500 mt-0.5">External calendars you've authorized AgentIQ to access.</p>
          </div>
          <Button size="sm" onClick={() => setShowConnect(true)} className="gap-1.5">
            <Plus className="w-4 h-4" /> Add New
          </Button>
        </div>

        {connections.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-gray-200 rounded-xl">
            <Globe className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <p className="font-medium text-gray-700">No calendars connected</p>
            <p className="text-sm text-gray-400 mt-1 mb-4">Connect Google, Outlook, or other calendars</p>
            <Button variant="outline" size="sm" onClick={() => setShowConnect(true)}>
              <Plus className="w-4 h-4 mr-1.5" /> Connect Calendar
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {connections.map(conn => {
              const pc = providerConf(conn.provider);
              const broken = conn.status === "error";
              return (
                <div key={conn.id} className={`border rounded-xl p-4 bg-white transition-all ${broken ? "border-red-200 bg-red-50/30" : "border-gray-200"}`}>
                  {broken && (
                    <div className="flex items-center gap-2 text-xs text-red-600 bg-red-100 border border-red-200 rounded-lg px-3 py-2 mb-3">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      Reconnect your integration — access token may have expired.
                      <button className="ml-auto font-semibold underline">Reconnect</button>
                    </div>
                  )}
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0" style={{ backgroundColor: pc.bg, color: pc.color }}>
                      {pc.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900">{pc.label}</p>
                      <p className="text-xs text-gray-500 truncate">{conn.email}</p>
                      {conn.syncedAt && (
                        <p className="text-[10px] text-gray-400 mt-0.5">Last synced: {new Date(conn.syncedAt).toLocaleString()}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {broken ? (
                        <span className="flex items-center gap-1 text-xs text-red-600 font-medium">
                          <AlertCircle className="w-3.5 h-3.5" /> Error
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Active
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 ml-1">
                      <button
                        onClick={() => handleSync(conn.id)}
                        disabled={syncing === conn.id}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                        title="Sync now"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncing === conn.id ? "animate-spin" : ""}`} />
                      </button>
                      <button
                        onClick={() => handleDisconnect(conn.id)}
                        disabled={disconnecting === conn.id}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                        title="Disconnect"
                      >
                        {disconnecting === conn.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Sync type */}
                  <div className="mt-3 pt-3 border-t border-gray-100 flex items-center gap-4">
                    <span className="text-xs font-medium text-gray-600">Sync Mode:</span>
                    {[
                      { id: false, label: "One-Way Sync", desc: "Block slots only" },
                      { id: true,  label: "Two-Way Sync", desc: "Create appointments + contacts" },
                    ].map(opt => (
                      <button
                        key={String(opt.id)}
                        onClick={() => toggleSyncType(conn, opt.id)}
                        className={`flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg border transition-all ${conn.settings?.twoWaySync === opt.id ? "border-blue-300 bg-blue-50 text-blue-700 font-medium" : "border-gray-200 text-gray-500 hover:border-gray-300"}`}
                      >
                        {opt.id ? <Zap className="w-3 h-3" /> : <RotateCcw className="w-3 h-3" />}
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Calendar Configuration */}
      {connections.length > 0 && (
        <div className="border-t border-gray-200 pt-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-gray-900">Calendar Configuration</h3>
            <p className="text-sm text-gray-500 mt-0.5">Control how events from connected calendars affect your availability.</p>
          </div>

          <div className="grid gap-4">
            {/* Linked Calendar */}
            <div className="border border-gray-200 rounded-xl p-4 bg-white">
              <div className="flex items-center gap-2 mb-2">
                <Link2 className="w-4 h-4 text-blue-600" />
                <span className="text-sm font-semibold text-gray-900">Linked Calendar</span>
                <Badge variant="outline" className="text-[10px] ml-1">Events imported here</Badge>
              </div>
              <p className="text-xs text-gray-500 mb-3">Import events from a connected calendar into AgentIQ. New bookings are also written back here.</p>
              <Select defaultValue={connections[0]?.id?.toString()}>
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Select calendar…" />
                </SelectTrigger>
                <SelectContent>
                  {connections.map(c => (
                    <SelectItem key={c.id} value={c.id.toString()}>
                      {providerConf(c.provider).label} — {c.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Conflict Calendars */}
            <div className="border border-gray-200 rounded-xl p-4 bg-white">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="w-4 h-4 text-amber-500" />
                <span className="text-sm font-semibold text-gray-900">Conflict Calendars</span>
                <Badge variant="outline" className="text-[10px] ml-1 bg-amber-50 text-amber-700 border-amber-200">Blocks availability</Badge>
              </div>
              <p className="text-xs text-gray-500 mb-3">Events from these calendars will automatically block booking slots when marked as Busy.</p>
              <div className="space-y-2">
                {connections.map(conn => (
                  <div key={conn.id} className="flex items-center gap-3">
                    <Switch defaultChecked />
                    <span className="text-sm text-gray-700">{providerConf(conn.provider).label} — {conn.email}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <ConnectCalendarDialog open={showConnect} onClose={() => setShowConnect(false)} onSaved={load} accountId={accountId} />
    </div>
  );
}

// ─── CreateCalendarDialog ─────────────────────────────────────────────────────

function CreateCalendarDialog({ open, onClose, onSave }: {
  open: boolean; onClose: () => void; onSave: (data: any) => void;
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState<"personal" | "round_robin">("personal");

  const save = () => {
    if (!name.trim()) return;
    onSave({ name: name.trim(), type });
    setName(""); setType("personal");
  };

  return (
    <Sheet open={open} onOpenChange={v => !v && onClose()}>
      <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0"><SheetTitle>Create Calendar</SheetTitle></SheetHeader>
        <div className="space-y-4 py-1">
          <div>
            <p className="text-sm font-medium text-gray-700 mb-2">Calendar Type</p>
            <div className="grid grid-cols-2 gap-3">
              {[
                { id: "personal" as const, label: "Personal Booking", desc: "One host. Clients book directly with you.", Icon: User },
                { id: "round_robin" as const, label: "Round Robin", desc: "Rotate bookings across a team.", Icon: Users },
              ].map(t => (
                <button key={t.id} onClick={() => setType(t.id)}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${type === t.id ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-gray-300"}`}>
                  <t.Icon className={`w-5 h-5 mb-2 ${type === t.id ? "text-blue-600" : "text-gray-400"}`} />
                  <div className={`text-sm font-semibold ${type === t.id ? "text-blue-700" : "text-gray-800"}`}>{t.label}</div>
                  <div className="text-xs text-gray-500 mt-0.5 leading-tight">{t.desc}</div>
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Calendar Name</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder={type === "personal" ? "e.g. 1:1 Consultation" : "e.g. Support Team"} onKeyDown={e => e.key === "Enter" && save()} autoFocus />
          </div>
        </div>
        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={!name.trim()}>Create Calendar</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── CalendarListTab ──────────────────────────────────────────────────────────

function CalendarListTab({ accountId, onEdit }: { accountId: number; onEdit: (cal: CalendarRecord) => void }) {
  const { toast } = useToast();
  const [calendars, setCalendars] = useState<CalendarRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [sharingCal, setSharingCal] = useState<CalendarRecord | null>(null);

  const load = useCallback(async () => {
    try { setCalendars(await apiFetch<CalendarRecord[]>(`/accounts/${accountId}/calendars`)); }
    catch { toast({ title: "Failed to load calendars", variant: "destructive" }); }
    finally { setLoading(false); }
  }, [accountId]);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (data: any) => {
    try {
      const row = await apiFetch<CalendarRecord>(`/accounts/${accountId}/calendars`, { method: "POST", body: JSON.stringify(data) });
      setCalendars(p => [...p, row]);
      setShowCreate(false);
      toast({ title: "Calendar created" });
      onEdit(row);
    } catch { toast({ title: "Failed to create calendar", variant: "destructive" }); }
  };

  const handleSlugUpdated = (updated: CalendarRecord) => {
    setCalendars(p => p.map(c => c.id === updated.id ? updated : c));
    setSharingCal(updated);
  };

  const toggleActive = async (cal: CalendarRecord) => {
    try {
      const updated = await apiFetch<CalendarRecord>(`/accounts/${accountId}/calendars/${cal.id}`, {
        method: "PATCH", body: JSON.stringify({ isActive: !cal.isActive }),
      });
      setCalendars(p => p.map(c => c.id === updated.id ? updated : c));
    } catch { toast({ title: "Failed to update", variant: "destructive" }); }
  };

  if (loading) return <div className="flex items-center justify-center py-20 text-gray-400 text-sm">Loading…</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-base font-semibold text-gray-900">Calendars</h3>
          <p className="text-sm text-gray-500 mt-0.5">Create and manage booking calendars for your business.</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-1.5">
          <Plus className="w-4 h-4" /> New Calendar
        </Button>
      </div>

      {calendars.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-gray-200 rounded-xl">
          <CalendarDays className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="font-semibold text-gray-700">No calendars yet</p>
          <p className="text-sm text-gray-400 mt-1 mb-5">Create your first calendar to start accepting bookings.</p>
          <Button onClick={() => setShowCreate(true)} className="gap-2">
            <Plus className="w-4 h-4" /> Create Calendar
          </Button>
        </div>
      ) : (
        <div className="grid gap-3">
          {calendars.map(cal => (
            <div key={cal.id} className={`flex items-center gap-4 p-4 border rounded-xl bg-white transition-all hover:shadow-sm ${!cal.isActive ? "opacity-60" : ""}`}>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: cal.color + "20" }}>
                <div className="w-5 h-5 rounded-full" style={{ backgroundColor: cal.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-gray-900 text-sm">{cal.name}</span>
                  <Badge variant="outline" className="text-[10px] capitalize">
                    {cal.type === "personal" ? "Personal" : "Round Robin"}
                  </Badge>
                  {!cal.isActive && <Badge variant="outline" className="text-[10px] text-gray-400 border-gray-200">Inactive</Badge>}
                </div>
                {cal.description && <p className="text-xs text-gray-500 mt-0.5 truncate">{cal.description}</p>}
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-[11px] text-gray-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {cal.slotDuration} min slots
                  </span>
                  {cal.type === "round_robin" && (
                    <span className="text-[11px] text-gray-400 flex items-center gap-1">
                      <Users className="w-3 h-3" /> {(cal.teamMembers || []).length} members
                    </span>
                  )}
                  {cal.slug && (
                    <button
                      onClick={() => setSharingCal(cal)}
                      className="text-[11px] text-blue-500 flex items-center gap-1 hover:text-blue-700 transition-colors"
                    >
                      <Link2 className="w-3 h-3" /> /book/{cal.slug}
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-1.5 mr-1">
                  <Switch checked={cal.isActive} onCheckedChange={() => toggleActive(cal)} />
                </div>
                <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5" onClick={() => setSharingCal(cal)}>
                  <Share2 className="w-3.5 h-3.5" /> Share
                </Button>
                <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5" onClick={() => onEdit(cal)}>
                  <Settings className="w-3.5 h-3.5" /> Edit
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <CreateCalendarDialog open={showCreate} onClose={() => setShowCreate(false)} onSave={handleCreate} />
      {sharingCal && (
        <ShareCalendarDialog
          open={!!sharingCal}
          onClose={() => setSharingCal(null)}
          cal={sharingCal}
          accountId={accountId}
          onSlugUpdated={handleSlugUpdated}
        />
      )}
    </div>
  );
}

// ─── CalendarSettingsPage ─────────────────────────────────────────────────────

type MainTab = "calendars" | "connections";

export function CalendarSettingsPage({ accountId }: { accountId: number }) {
  const [tab, setTab] = useState<MainTab>("calendars");
  const [editing, setEditing] = useState<CalendarRecord | null>(null);
  const [calendars, setCalendars] = useState<CalendarRecord[]>([]);

  const handleEdit = (cal: CalendarRecord) => setEditing(cal);
  const handleBack = () => setEditing(null);

  const handleUpdate = (updated: CalendarRecord) => {
    setCalendars(p => p.map(c => c.id === updated.id ? updated : c));
    setEditing(updated);
  };

  const handleDelete = (id: number) => {
    setCalendars(p => p.filter(c => c.id !== id));
    setEditing(null);
  };

  if (editing) {
    return (
      <CalendarEditPanel
        cal={editing}
        accountId={accountId}
        onBack={handleBack}
        onUpdate={handleUpdate}
        onDelete={handleDelete}
      />
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {/* Page header */}
      <div className="mb-6">
        <h2 className="text-xl font-bold text-gray-900">Calendar Settings</h2>
        <p className="text-sm text-gray-500 mt-1">Manage your booking calendars and external calendar connections.</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 mb-6">
        {[
          { id: "calendars" as const, label: "Calendar List", icon: CalendarDays },
          { id: "connections" as const, label: "Connections", icon: Link2 },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${tab === t.id ? "border-blue-600 text-blue-600" : "border-transparent text-gray-500 hover:text-gray-800"}`}
          >
            <t.icon className="w-4 h-4" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === "calendars" && <CalendarListTab accountId={accountId} onEdit={handleEdit} />}
      {tab === "connections" && <ConnectionsTab accountId={accountId} />}
    </div>
  );
}
