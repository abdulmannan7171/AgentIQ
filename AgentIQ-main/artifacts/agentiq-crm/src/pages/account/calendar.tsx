import { useState, useEffect, useCallback, useMemo } from "react";
import {
  format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval,
  isSameDay, isSameMonth, addMonths, subMonths, addWeeks, subWeeks, addDays, subDays,
  parseISO, isToday, getHours, getMinutes, setHours, setMinutes, startOfDay, endOfDay,
} from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  ChevronLeft, ChevronRight, Plus, Calendar, Clock, User, MapPin,
  MoreHorizontal, CheckCircle2, XCircle, AlertCircle, RefreshCw,
  Settings, Trash2, Edit3, Link2, Users, CalendarDays, Star, RotateCcw,
} from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useLocation } from "wouter";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CalendarRecord {
  id: number;
  accountId: number;
  name: string;
  type: "personal" | "round_robin";
  description?: string;
  color: string;
  slotDuration: number;
  teamMembers: string[];
  settings: Record<string, any>;
  isActive: boolean;
  createdAt: string;
}

interface Appointment {
  id: number;
  accountId: number;
  calendarId?: number;
  contactId?: number;
  contactName: string;
  serviceType: string;
  date: string;
  time: string;
  status: "confirmed" | "pending" | "cancelled" | "completed";
  value: number;
  assignedTo?: string;
  location?: string;
  address?: string;
  duration: number;
  notes?: string;
  cancelReason?: string;
  startDatetime?: string;
  endDatetime?: string;
  createdAt: string;
}

type CalView = "month" | "week" | "day";

interface ExternalEvent {
  id: number;
  connectionId: number;
  title: string;
  calendarName?: string;
  startDatetime: string;
  endDatetime: string;
  isAllDay?: boolean;
  location?: string;
}

// ─── API ──────────────────────────────────────────────────────────────────────

async function apiFetch<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const STATUS_CONFIG = {
  confirmed:  { label: "Confirmed",  color: "bg-green-500",  icon: CheckCircle2,   text: "text-green-700",  bg: "bg-green-50 border-green-200" },
  pending:    { label: "Pending",    color: "bg-amber-400",  icon: AlertCircle,    text: "text-amber-700",  bg: "bg-amber-50 border-amber-200" },
  cancelled:  { label: "Cancelled",  color: "bg-red-400",    icon: XCircle,        text: "text-red-700",    bg: "bg-red-50 border-red-200" },
  completed:  { label: "Completed",  color: "bg-slate-400",  icon: CheckCircle2,   text: "text-slate-600",  bg: "bg-slate-50 border-slate-200" },
};

const CALENDAR_COLORS = [
  "#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6",
  "#EC4899", "#06B6D4", "#84CC16", "#F97316", "#6366F1",
];

const BUSINESS_HOURS = Array.from({ length: 14 }, (_, i) => i + 7); // 7am – 8pm

function timeToMinutes(timeStr: string): number {
  const m = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!m) return 0;
  let h = parseInt(m[1]);
  const min = parseInt(m[2]);
  const meridiem = m[3].toUpperCase();
  if (meridiem === "PM" && h !== 12) h += 12;
  if (meridiem === "AM" && h === 12) h = 0;
  return h * 60 + min;
}

function minutesToPosition(minutes: number, hourHeight = 80): number {
  const startMin = 7 * 60; // 7am
  return ((minutes - startMin) / 60) * hourHeight;
}

function getDateAppointments(appointments: Appointment[], date: Date): Appointment[] {
  const dateStr = format(date, "yyyy-MM-dd");
  return appointments.filter(a => a.date === dateStr);
}

// ─── CreateCalendarDialog ─────────────────────────────────────────────────────

function CreateCalendarDialog({
  open, onClose, onSave, editCal,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
  editCal?: CalendarRecord | null;
}) {
  const [form, setForm] = useState({
    name: "", type: "personal" as "personal" | "round_robin",
    description: "", color: "#3B82F6", slotDuration: 60,
    teamMembers: [] as string[], newMember: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editCal) {
      setForm({
        name: editCal.name, type: editCal.type, description: editCal.description || "",
        color: editCal.color, slotDuration: editCal.slotDuration,
        teamMembers: editCal.teamMembers || [], newMember: "",
      });
    } else {
      setForm({ name: "", type: "personal", description: "", color: "#3B82F6", slotDuration: 60, teamMembers: [], newMember: "" });
    }
  }, [editCal, open]);

  const addMember = () => {
    if (!form.newMember.trim()) return;
    setForm(f => ({ ...f, teamMembers: [...f.teamMembers, f.newMember.trim()], newMember: "" }));
  };

  const removeMember = (i: number) => setForm(f => ({ ...f, teamMembers: f.teamMembers.filter((_, idx) => idx !== i) }));

  const handleSubmit = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await onSave({ name: form.name, type: form.type, description: form.description, color: form.color, slotDuration: form.slotDuration, teamMembers: form.teamMembers });
      onClose();
    } finally { setSaving(false); }
  };

  return (
    <Sheet open={open} onOpenChange={v => !v && onClose()}>
      <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <SheetTitle>{editCal ? "Edit Calendar" : "Create New Calendar"}</SheetTitle>
        </SheetHeader>
        <div className="space-y-4">
          <div>
            <Label>Calendar Name</Label>
            <Input className="mt-1" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Strategy Calls" />
          </div>
          <div>
            <Label>Type</Label>
            <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v as any }))}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="personal">
                  <div className="flex items-center gap-2"><User className="w-4 h-4" /> Personal Booking</div>
                </SelectItem>
                <SelectItem value="round_robin">
                  <div className="flex items-center gap-2"><Users className="w-4 h-4" /> Round Robin</div>
                </SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-1">
              {form.type === "personal" ? "All bookings go to one person." : "Bookings are distributed evenly across your team."}
            </p>
          </div>
          <div>
            <Label>Description</Label>
            <Input className="mt-1" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Optional" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Color</Label>
              <div className="flex flex-wrap gap-2 mt-2">
                {CALENDAR_COLORS.map(c => (
                  <button
                    key={c} onClick={() => setForm(f => ({ ...f, color: c }))}
                    className={`w-6 h-6 rounded-full border-2 transition-all ${form.color === c ? "border-slate-900 scale-110" : "border-transparent"}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div>
              <Label>Slot Duration</Label>
              <Select value={String(form.slotDuration)} onValueChange={v => setForm(f => ({ ...f, slotDuration: parseInt(v) }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[15, 30, 45, 60, 90, 120].map(d => <SelectItem key={d} value={String(d)}>{d} min</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          {form.type === "round_robin" && (
            <div>
              <Label>Team Members</Label>
              <div className="mt-1 flex gap-2">
                <Input
                  value={form.newMember}
                  onChange={e => setForm(f => ({ ...f, newMember: e.target.value }))}
                  onKeyDown={e => e.key === "Enter" && addMember()}
                  placeholder="Add member name..."
                />
                <Button variant="outline" size="sm" onClick={addMember}>Add</Button>
              </div>
              <div className="flex flex-wrap gap-1 mt-2">
                {form.teamMembers.map((m, i) => (
                  <Badge key={i} variant="secondary" className="gap-1">
                    {m}
                    <button onClick={() => removeMember(i)} className="ml-1 hover:text-destructive">×</button>
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving || !form.name.trim()}>
            {saving ? "Saving..." : editCal ? "Save Changes" : "Create Calendar"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── CreateAppointmentDialog ──────────────────────────────────────────────────

function CreateAppointmentDialog({
  open, onClose, onSave, calendars, defaultDate, editApt,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
  calendars: CalendarRecord[];
  defaultDate?: Date;
  editApt?: Appointment | null;
}) {
  const defaultCalId = calendars[0]?.id ? String(calendars[0].id) : "none";
  const [form, setForm] = useState({
    calendarId: defaultCalId,
    contactName: "", serviceType: "", date: format(defaultDate || new Date(), "yyyy-MM-dd"),
    time: "09:00 AM", status: "confirmed", value: "", assignedTo: "", location: "", duration: "60", notes: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editApt) {
      setForm({
        calendarId: editApt.calendarId ? String(editApt.calendarId) : defaultCalId,
        contactName: editApt.contactName, serviceType: editApt.serviceType,
        date: editApt.date, time: editApt.time, status: editApt.status,
        value: String(editApt.value), assignedTo: editApt.assignedTo || "",
        location: editApt.location || editApt.address || "",
        duration: String(editApt.duration), notes: editApt.notes || "",
      });
    } else {
      setForm(f => ({
        ...f, calendarId: defaultCalId,
        contactName: "", serviceType: "", date: format(defaultDate || new Date(), "yyyy-MM-dd"),
        time: "09:00 AM", status: "confirmed", value: "", assignedTo: "", location: "", duration: "60", notes: "",
      }));
    }
  }, [editApt, open, defaultDate]);

  const selectedCal = calendars.find(c => String(c.id) === form.calendarId);

  const handleSubmit = async () => {
    if (!form.contactName.trim() || !form.serviceType.trim()) return;
    setSaving(true);
    try {
      await onSave({
        calendarId: form.calendarId !== "none" ? parseInt(form.calendarId) : undefined,
        contactName: form.contactName, serviceType: form.serviceType,
        date: form.date, time: form.time, status: form.status,
        value: parseFloat(form.value) || 0, assignedTo: form.assignedTo || undefined,
        location: form.location || undefined, duration: parseInt(form.duration) || 60,
        notes: form.notes || undefined,
      });
      onClose();
    } finally { setSaving(false); }
  };

  return (
    <Sheet open={open} onOpenChange={v => !v && onClose()}>
      <SheetContent className="w-[540px] sm:max-w-none flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <SheetTitle>{editApt ? "Edit Appointment" : "New Appointment"}</SheetTitle>
        </SheetHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Label>Contact Name *</Label>
              <Input className="mt-1" value={form.contactName} onChange={e => setForm(f => ({ ...f, contactName: e.target.value }))} placeholder="John Doe" />
            </div>
            <div className="col-span-2">
              <Label>Service / Title *</Label>
              <Input className="mt-1" value={form.serviceType} onChange={e => setForm(f => ({ ...f, serviceType: e.target.value }))} placeholder="e.g. AC Inspection" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Date</Label>
              <Input className="mt-1" type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
            </div>
            <div>
              <Label>Time</Label>
              <Select value={form.time} onValueChange={v => setForm(f => ({ ...f, time: v }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["07:00 AM","07:30 AM","08:00 AM","08:30 AM","09:00 AM","09:30 AM","10:00 AM","10:30 AM","11:00 AM","11:30 AM","12:00 PM","12:30 PM","01:00 PM","01:30 PM","02:00 PM","02:30 PM","03:00 PM","03:30 PM","04:00 PM","04:30 PM","05:00 PM","05:30 PM","06:00 PM"].map(t => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Duration</Label>
              <Select value={form.duration} onValueChange={v => setForm(f => ({ ...f, duration: v }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[15, 30, 45, 60, 90, 120, 180].map(d => <SelectItem key={d} value={String(d)}>{d} min</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Status</Label>
              <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="confirmed">Confirmed</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Calendar</Label>
              <Select value={form.calendarId} onValueChange={v => setForm(f => ({ ...f, calendarId: v }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {calendars.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                  <SelectItem value="none">No Calendar</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Revenue ($)</Label>
              <Input className="mt-1" type="number" value={form.value} onChange={e => setForm(f => ({ ...f, value: e.target.value }))} placeholder="0.00" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>
                Assigned To
                {selectedCal?.type === "round_robin" && <span className="text-xs text-muted-foreground ml-1">(auto for Round Robin)</span>}
              </Label>
              {selectedCal?.type === "round_robin" ? (
                <Select value={form.assignedTo || "auto"} onValueChange={v => setForm(f => ({ ...f, assignedTo: v === "auto" ? "" : v }))}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">Auto-assign (Round Robin)</SelectItem>
                    {(selectedCal?.teamMembers || []).map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : (
                <Input className="mt-1" value={form.assignedTo} onChange={e => setForm(f => ({ ...f, assignedTo: e.target.value }))} placeholder="Team member name" />
              )}
            </div>
            <div>
              <Label>Location</Label>
              <Input className="mt-1" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} placeholder="Address or link" />
            </div>
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea className="mt-1" rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Internal notes..." />
          </div>
        </div>
        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving || !form.contactName.trim() || !form.serviceType.trim()}>
            {saving ? "Saving..." : editApt ? "Save Changes" : "Create Appointment"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── AppointmentDetailSheet ───────────────────────────────────────────────────

function AppointmentDetailSheet({
  apt, calendar, open, onClose, onUpdate, onDelete,
}: {
  apt: Appointment | null;
  calendar?: CalendarRecord;
  open: boolean;
  onClose: () => void;
  onUpdate: (id: number, data: Partial<Appointment>) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notes, setNotes] = useState("");
  const [editingNotes, setEditingNotes] = useState(false);

  useEffect(() => {
    if (apt) { setNotes(apt.notes || ""); setEditingNotes(false); }
    setConfirmDelete(false);
  }, [apt]);

  if (!apt) return null;
  const sc = STATUS_CONFIG[apt.status] || STATUS_CONFIG.confirmed;
  const StatusIcon = sc.icon;

  const handleStatusChange = async (status: string) => {
    setSaving(true);
    try { await onUpdate(apt.id, { status: status as any }); }
    finally { setSaving(false); }
  };

  const handleNotesSave = async () => {
    setSaving(true);
    try { await onUpdate(apt.id, { notes }); setEditingNotes(false); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    setSaving(true);
    try { await onDelete(apt.id); onClose(); }
    finally { setSaving(false); }
  };

  return (
    <Sheet open={open} onOpenChange={v => !v && onClose()}>
      <SheetContent className="w-[420px] sm:max-w-[420px] overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: calendar?.color || "#3B82F6" }} />
            Appointment Details
          </SheetTitle>
        </SheetHeader>
        <div className="mt-6 space-y-5">
          {/* Status */}
          <div className={`rounded-lg border p-4 ${sc.bg}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <StatusIcon className={`w-5 h-5 ${sc.text}`} />
                <span className={`font-semibold ${sc.text}`}>{sc.label}</span>
              </div>
              <Select value={apt.status} onValueChange={handleStatusChange} disabled={saving}>
                <SelectTrigger className="h-7 w-auto text-xs border-0 bg-transparent">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="confirmed">Confirmed</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Main info */}
          <div>
            <h2 className="text-xl font-bold">{apt.serviceType}</h2>
            <p className="text-muted-foreground">{apt.contactName}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <CalendarDays className="w-4 h-4" />
              <div>
                <div className="font-medium text-foreground">{format(parseISO(apt.date), "EEEE, MMM d")}</div>
                <div>{apt.time}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Clock className="w-4 h-4" />
              <div>
                <div className="font-medium text-foreground">{apt.duration} min</div>
                <div>Duration</div>
              </div>
            </div>
            {apt.assignedTo && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <User className="w-4 h-4" />
                <div>
                  <div className="font-medium text-foreground">{apt.assignedTo}</div>
                  <div>Assigned to</div>
                </div>
              </div>
            )}
            {apt.value > 0 && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Star className="w-4 h-4" />
                <div>
                  <div className="font-medium text-foreground">${apt.value.toLocaleString()}</div>
                  <div>Revenue</div>
                </div>
              </div>
            )}
            {(apt.location || apt.address) && (
              <div className="col-span-2 flex items-center gap-2 text-muted-foreground">
                <MapPin className="w-4 h-4" />
                <div>
                  <div className="font-medium text-foreground">{apt.location || apt.address}</div>
                </div>
              </div>
            )}
          </div>

          {calendar && (
            <div className="flex items-center gap-2 text-sm py-2 px-3 rounded-md bg-muted">
              <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: calendar.color }} />
              <span>{calendar.name}</span>
              <Badge variant="outline" className="text-xs ml-auto">
                {calendar.type === "round_robin" ? "Round Robin" : "Personal"}
              </Badge>
            </div>
          )}

          <Separator />

          {/* Notes */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Internal Notes</Label>
              {!editingNotes && (
                <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => setEditingNotes(true)}>
                  <Edit3 className="w-3 h-3 mr-1" /> Edit
                </Button>
              )}
            </div>
            {editingNotes ? (
              <>
                <Textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)} />
                <div className="flex gap-2 mt-2">
                  <Button size="sm" onClick={handleNotesSave} disabled={saving}>Save</Button>
                  <Button size="sm" variant="outline" onClick={() => { setNotes(apt.notes || ""); setEditingNotes(false); }}>Cancel</Button>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground min-h-[2rem]">{apt.notes || "No notes yet."}</p>
            )}
          </div>

          <Separator />

          {/* Actions */}
          <div className="flex gap-2">
            {!confirmDelete ? (
              <Button variant="destructive" size="sm" className="w-full" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="w-4 h-4 mr-1.5" /> Delete Appointment
              </Button>
            ) : (
              <>
                <Button variant="destructive" size="sm" className="flex-1" onClick={handleDelete} disabled={saving}>
                  {saving ? "Deleting..." : "Confirm Delete"}
                </Button>
                <Button variant="outline" size="sm" className="flex-1" onClick={() => setConfirmDelete(false)}>Cancel</Button>
              </>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── Month View ───────────────────────────────────────────────────────────────

function MonthView({
  currentDate, appointments, calendars, onDayClick, onAptClick, filterCalId,
}: {
  currentDate: Date;
  appointments: Appointment[];
  calendars: CalendarRecord[];
  onDayClick: (d: Date) => void;
  onAptClick: (a: Appointment) => void;
  filterCalId: string;
}) {
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });
  const calMap = Object.fromEntries(calendars.map(c => [c.id, c]));

  const filteredApts = useMemo(() => {
    if (filterCalId === "all") return appointments;
    return appointments.filter(a => a.calendarId === parseInt(filterCalId));
  }, [appointments, filterCalId]);

  return (
    <div className="flex-1 overflow-hidden flex flex-col">
      {/* Day headers */}
      <div className="grid grid-cols-7 border-b border-border">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => (
          <div key={d} className="py-2 text-center text-xs font-semibold text-muted-foreground">{d}</div>
        ))}
      </div>
      {/* Grid */}
      <div className="flex-1 overflow-y-auto">
        <div className="grid grid-cols-7 h-full" style={{ gridTemplateRows: `repeat(${days.length / 7}, minmax(100px, 1fr))` }}>
          {days.map(day => {
            const dayApts = getDateAppointments(filteredApts, day);
            const isCurrentMonth = isSameMonth(day, currentDate);
            const isDayToday = isToday(day);
            const visible = dayApts.slice(0, 3);
            const more = dayApts.length - 3;

            return (
              <div
                key={day.toISOString()}
                className={`border-r border-b border-border p-1.5 cursor-pointer hover:bg-muted/30 transition-colors ${!isCurrentMonth ? "bg-muted/10" : ""}`}
                onClick={() => onDayClick(day)}
              >
                <div className={`text-xs font-medium mb-1 w-6 h-6 flex items-center justify-center rounded-full ${isDayToday ? "bg-blue-600 text-white" : isCurrentMonth ? "text-foreground" : "text-muted-foreground/40"}`}>
                  {format(day, "d")}
                </div>
                <div className="space-y-0.5">
                  {visible.map(a => {
                    const cal = calMap[a.calendarId ?? 0];
                    const sc = STATUS_CONFIG[a.status];
                    return (
                      <div
                        key={a.id}
                        onClick={e => { e.stopPropagation(); onAptClick(a); }}
                        className="text-xs px-1.5 py-0.5 rounded text-white truncate cursor-pointer hover:opacity-90 transition-opacity"
                        style={{ backgroundColor: sc?.color === "bg-slate-400" ? "#94a3b8" : cal?.color || "#3B82F6", opacity: a.status === "cancelled" ? 0.5 : 1 }}
                        title={`${a.time} - ${a.serviceType} (${a.contactName})`}
                      >
                        {a.time.slice(0, 5).trim()} {a.serviceType}
                      </div>
                    );
                  })}
                  {more > 0 && (
                    <div className="text-xs text-muted-foreground px-1.5 cursor-pointer hover:text-foreground" onClick={e => { e.stopPropagation(); onDayClick(day); }}>
                      +{more} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Week View ────────────────────────────────────────────────────────────────

function WeekView({
  currentDate, appointments, calendars, onSlotClick, onAptClick, filterCalId, externalEvents,
}: {
  currentDate: Date;
  appointments: Appointment[];
  calendars: CalendarRecord[];
  onSlotClick: (d: Date, hour: number) => void;
  onAptClick: (a: Appointment) => void;
  filterCalId: string;
  externalEvents: ExternalEvent[];
}) {
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 0 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const calMap = Object.fromEntries(calendars.map(c => [c.id, c]));
  const HOUR_HEIGHT = 72;

  const filteredApts = useMemo(() => {
    if (filterCalId === "all") return appointments;
    return appointments.filter(a => a.calendarId === parseInt(filterCalId));
  }, [appointments, filterCalId]);

  const weekExternalEvents = useMemo(() => {
    const ws = startOfWeek(currentDate, { weekStartsOn: 0 });
    const we = endOfWeek(currentDate, { weekStartsOn: 0 });
    return externalEvents.filter(e => {
      const start = new Date(e.startDatetime);
      return start >= ws && start <= we;
    });
  }, [externalEvents, currentDate]);

  return (
    <div className="flex-1 overflow-auto flex flex-col">
      {/* Day header */}
      <div className="grid border-b border-border sticky top-0 bg-background z-10" style={{ gridTemplateColumns: "56px repeat(7, 1fr)" }}>
        <div className="border-r border-border" />
        {days.map(day => (
          <div key={day.toISOString()} className={`py-2 text-center border-r border-border ${isToday(day) ? "bg-blue-50" : ""}`}>
            <div className="text-xs text-muted-foreground">{format(day, "EEE")}</div>
            <div className={`text-sm font-bold mt-0.5 w-8 h-8 mx-auto flex items-center justify-center rounded-full ${isToday(day) ? "bg-blue-600 text-white" : ""}`}>
              {format(day, "d")}
            </div>
          </div>
        ))}
      </div>
      {/* Time grid */}
      <div className="flex-1 overflow-y-auto">
        <div className="relative" style={{ gridTemplateColumns: "56px repeat(7, 1fr)" }}>
          {BUSINESS_HOURS.map(hour => (
            <div key={hour} className="grid border-b border-border" style={{ gridTemplateColumns: "56px repeat(7, 1fr)", minHeight: HOUR_HEIGHT }}>
              <div className="border-r border-border flex items-start justify-end pr-2 pt-1">
                <span className="text-xs text-muted-foreground">{hour === 12 ? "12 PM" : hour > 12 ? `${hour - 12} PM` : `${hour} AM`}</span>
              </div>
              {days.map(day => (
                <div
                  key={day.toISOString()}
                  className="border-r border-border relative cursor-pointer hover:bg-muted/20 transition-colors"
                  style={{ minHeight: HOUR_HEIGHT }}
                  onClick={() => onSlotClick(day, hour)}
                />
              ))}
            </div>
          ))}
          {/* External event blocked slots */}
          {weekExternalEvents.map(ev => {
            const start = new Date(ev.startDatetime);
            const end = new Date(ev.endDatetime);
            const dayIdx = days.findIndex(d => isSameDay(d, start));
            if (dayIdx === -1) return null;
            const startMins = start.getHours() * 60 + start.getMinutes();
            const endMins = end.getHours() * 60 + end.getMinutes();
            if (endMins < 7 * 60 || startMins > 20 * 60) return null;
            const clampedStart = Math.max(startMins, 7 * 60);
            const top = ((clampedStart - 7 * 60) / 60) * HOUR_HEIGHT;
            const height = Math.max(((endMins - clampedStart) / 60) * HOUR_HEIGHT, 16);
            const colWidth = 100 / 7;
            return (
              <div
                key={`ext-${ev.id}`}
                className="absolute rounded text-xs p-1 overflow-hidden pointer-events-none"
                style={{
                  top,
                  left: `calc(56px + ${dayIdx * colWidth}% + 1px)`,
                  width: `calc(${colWidth}% - 6px)`,
                  height,
                  background: "repeating-linear-gradient(45deg, #e5e7eb, #e5e7eb 3px, #f3f4f6 3px, #f3f4f6 8px)",
                  border: "1px solid #d1d5db",
                  zIndex: 5,
                }}
                title={`${ev.title} (${start.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} – ${end.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})`}
              >
                <span className="text-gray-500 font-medium leading-none">{ev.title}</span>
              </div>
            );
          })}
          {/* Appointment overlays */}
          {filteredApts.map(a => {
            const dayIdx = days.findIndex(d => isSameDay(d, parseISO(a.date)));
            if (dayIdx === -1) return null;
            const aptMins = timeToMinutes(a.time);
            if (aptMins < 7 * 60 || aptMins > 20 * 60) return null;
            const top = minutesToPosition(aptMins, HOUR_HEIGHT);
            const height = Math.max((a.duration / 60) * HOUR_HEIGHT, 24);
            const cal = calMap[a.calendarId ?? 0];
            const color = cal?.color || "#3B82F6";
            const colWidth = 100 / 7;

            return (
              <div
                key={a.id}
                className="absolute rounded text-white text-xs p-1.5 cursor-pointer hover:opacity-90 shadow-sm transition-opacity overflow-hidden"
                style={{
                  top: top + (BUSINESS_HOURS.length > 0 ? 0 : 0),
                  left: `calc(56px + ${dayIdx * colWidth}%)`,
                  width: `calc(${colWidth}% - 4px)`,
                  height: height,
                  backgroundColor: a.status === "cancelled" ? "#94a3b8" : color,
                  opacity: a.status === "cancelled" ? 0.5 : 1,
                  zIndex: 10,
                }}
                onClick={e => { e.stopPropagation(); onAptClick(a); }}
              >
                <div className="font-semibold truncate">{a.serviceType}</div>
                <div className="opacity-80 truncate">{a.contactName}</div>
                {height > 40 && <div className="opacity-70 flex items-center gap-1"><Clock className="w-2.5 h-2.5" />{a.time}</div>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Day View ─────────────────────────────────────────────────────────────────

function DayView({
  currentDate, appointments, calendars, onSlotClick, onAptClick, filterCalId, externalEvents,
}: {
  currentDate: Date;
  appointments: Appointment[];
  calendars: CalendarRecord[];
  onSlotClick: (d: Date, hour: number) => void;
  onAptClick: (a: Appointment) => void;
  filterCalId: string;
  externalEvents: ExternalEvent[];
}) {
  const calMap = Object.fromEntries(calendars.map(c => [c.id, c]));
  const HOUR_HEIGHT = 80;

  const dayApts = useMemo(() => {
    const filtered = filterCalId === "all" ? appointments : appointments.filter(a => a.calendarId === parseInt(filterCalId));
    return filtered.filter(a => isSameDay(parseISO(a.date), currentDate));
  }, [appointments, currentDate, filterCalId]);

  const dayExternal = useMemo(() =>
    externalEvents.filter(e => isSameDay(new Date(e.startDatetime), currentDate)),
    [externalEvents, currentDate]);

  return (
    <div className="flex-1 overflow-auto">
      <div className="min-h-full">
        {/* Day header */}
        <div className={`py-4 px-4 text-center border-b border-border ${isToday(currentDate) ? "bg-blue-50" : ""}`}>
          <div className="text-sm text-muted-foreground">{format(currentDate, "EEEE")}</div>
          <div className={`text-3xl font-bold mt-0.5 ${isToday(currentDate) ? "text-blue-600" : ""}`}>{format(currentDate, "d")}</div>
          <div className="text-sm text-muted-foreground">{format(currentDate, "MMMM yyyy")}</div>
          {dayApts.length > 0 && <Badge className="mt-2">{dayApts.length} appointment{dayApts.length > 1 ? "s" : ""}</Badge>}
        </div>
        {/* Time grid */}
        <div className="relative">
          {BUSINESS_HOURS.map(hour => (
            <div
              key={hour}
              className="flex border-b border-border hover:bg-muted/20 cursor-pointer transition-colors"
              style={{ minHeight: HOUR_HEIGHT }}
              onClick={() => onSlotClick(currentDate, hour)}
            >
              <div className="w-16 flex-shrink-0 flex items-start justify-end pr-3 pt-2 border-r border-border">
                <span className="text-xs text-muted-foreground">{hour === 12 ? "12 PM" : hour > 12 ? `${hour - 12} PM` : `${hour} AM`}</span>
              </div>
              <div className="flex-1 relative" />
            </div>
          ))}
          {/* External blocked slots */}
          {dayExternal.map(ev => {
            const start = new Date(ev.startDatetime);
            const end = new Date(ev.endDatetime);
            const startMins = start.getHours() * 60 + start.getMinutes();
            const endMins = end.getHours() * 60 + end.getMinutes();
            if (endMins < 7 * 60 || startMins > 20 * 60) return null;
            const clampedStart = Math.max(startMins, 7 * 60);
            const top = ((clampedStart - 7 * 60) / 60) * HOUR_HEIGHT;
            const height = Math.max(((endMins - clampedStart) / 60) * HOUR_HEIGHT, 20);
            return (
              <div
                key={`ext-${ev.id}`}
                className="absolute left-16 right-2 rounded-lg text-xs p-2 overflow-hidden"
                style={{
                  top,
                  height,
                  background: "repeating-linear-gradient(45deg, #e5e7eb, #e5e7eb 4px, #f9fafb 4px, #f9fafb 10px)",
                  border: "1px solid #d1d5db",
                  zIndex: 5,
                }}
                title={`${ev.title} (${start.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} – ${end.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})`}
              >
                <div className="font-medium text-gray-500 truncate">{ev.title}</div>
                {height > 36 && <div className="text-gray-400 truncate">{start.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} – {end.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>}
              </div>
            );
          })}
          {/* Overlays */}
          {dayApts.map(a => {
            const aptMins = timeToMinutes(a.time);
            if (aptMins < 7 * 60 || aptMins > 20 * 60) return null;
            const top = minutesToPosition(aptMins, HOUR_HEIGHT);
            const height = Math.max((a.duration / 60) * HOUR_HEIGHT, 40);
            const cal = calMap[a.calendarId ?? 0];
            const color = cal?.color || "#3B82F6";
            const sc = STATUS_CONFIG[a.status];

            return (
              <div
                key={a.id}
                className="absolute left-16 right-4 rounded-lg shadow text-white p-3 cursor-pointer hover:opacity-90 transition-opacity"
                style={{
                  top, height,
                  backgroundColor: a.status === "cancelled" ? "#94a3b8" : color,
                  opacity: a.status === "cancelled" ? 0.5 : 1,
                  zIndex: 10,
                }}
                onClick={e => { e.stopPropagation(); onAptClick(a); }}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-semibold">{a.serviceType}</div>
                    <div className="text-sm opacity-80">{a.contactName}</div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge className={`text-xs border ${sc.bg} ${sc.text} border-current bg-white/20`}>
                      {sc.label}
                    </Badge>
                    {a.value > 0 && <span className="text-xs font-semibold">${a.value.toLocaleString()}</span>}
                  </div>
                </div>
                {height > 60 && (
                  <div className="mt-1 text-sm opacity-80 flex flex-wrap gap-3">
                    <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{a.time} · {a.duration}min</span>
                    {a.assignedTo && <span className="flex items-center gap-1"><User className="w-3.5 h-3.5" />{a.assignedTo}</span>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Main AccountCalendar ─────────────────────────────────────────────────────

export function AccountCalendar({ accountId }: { accountId: number }) {
  const [, setLocation] = useLocation();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<CalView>("month");
  const [calendars, setCalendars] = useState<CalendarRecord[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [externalEvents, setExternalEvents] = useState<ExternalEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCalId, setFilterCalId] = useState("all");

  const [showCreateCal, setShowCreateCal] = useState(false);
  const [editCal, setEditCal] = useState<CalendarRecord | null>(null);
  const [showCreateApt, setShowCreateApt] = useState(false);
  const [editApt, setEditApt] = useState<Appointment | null>(null);
  const [selectedApt, setSelectedApt] = useState<Appointment | null>(null);
  const [defaultNewDate, setDefaultNewDate] = useState<Date>(new Date());

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [cals, apts, extEvs] = await Promise.all([
        apiFetch<CalendarRecord[]>(`/accounts/${accountId}/calendars`),
        apiFetch<Appointment[]>(`/accounts/${accountId}/appointments`),
        apiFetch<ExternalEvent[]>(`/accounts/${accountId}/calendar-external-events`).catch(() => [] as ExternalEvent[]),
      ]);
      setCalendars(cals);
      setAppointments(apts);
      setExternalEvents(extEvs);
    } catch (e) {
      console.error(e);
    } finally { setLoading(false); }
  }, [accountId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Navigation
  const navigate = (dir: 1 | -1) => {
    if (view === "month") setCurrentDate(d => dir === 1 ? addMonths(d, 1) : subMonths(d, 1));
    else if (view === "week") setCurrentDate(d => dir === 1 ? addWeeks(d, 1) : subWeeks(d, 1));
    else setCurrentDate(d => dir === 1 ? addDays(d, 1) : subDays(d, 1));
  };

  const dateLabel = useMemo(() => {
    if (view === "month") return format(currentDate, "MMMM yyyy");
    if (view === "week") {
      const ws = startOfWeek(currentDate, { weekStartsOn: 0 });
      const we = endOfWeek(currentDate, { weekStartsOn: 0 });
      return `${format(ws, "MMM d")} – ${format(we, "MMM d, yyyy")}`;
    }
    return format(currentDate, "EEEE, MMMM d, yyyy");
  }, [currentDate, view]);

  // Handlers
  const handleDayClick = (d: Date) => {
    if (view === "month") { setCurrentDate(d); setView("day"); }
  };

  const handleSlotClick = (d: Date, hour: number) => {
    setDefaultNewDate(setHours(setMinutes(d, 0), hour));
    setEditApt(null);
    setShowCreateApt(true);
  };

  const handleAptClick = (a: Appointment) => setSelectedApt(a);

  const handleCreateApt = async (data: any) => {
    if (editApt) {
      const updated = await apiFetch<Appointment>(`/accounts/${accountId}/appointments/${editApt.id}`, {
        method: "PATCH", body: JSON.stringify(data),
      });
      setAppointments(prev => prev.map(a => a.id === updated.id ? updated : a));
    } else {
      const created = await apiFetch<Appointment>(`/accounts/${accountId}/appointments`, {
        method: "POST", body: JSON.stringify(data),
      });
      setAppointments(prev => [...prev, created]);
    }
    setEditApt(null);
  };

  const handleUpdateApt = async (id: number, data: Partial<Appointment>) => {
    const updated = await apiFetch<Appointment>(`/accounts/${accountId}/appointments/${id}`, {
      method: "PATCH", body: JSON.stringify(data),
    });
    setAppointments(prev => prev.map(a => a.id === updated.id ? updated : a));
    setSelectedApt(updated);
  };

  const handleDeleteApt = async (id: number) => {
    await apiFetch(`/accounts/${accountId}/appointments/${id}`, { method: "DELETE" });
    setAppointments(prev => prev.filter(a => a.id !== id));
    setSelectedApt(null);
  };

  const handleCreateCal = async (data: any) => {
    if (editCal) {
      const updated = await apiFetch<CalendarRecord>(`/accounts/${accountId}/calendars/${editCal.id}`, {
        method: "PATCH", body: JSON.stringify(data),
      });
      setCalendars(prev => prev.map(c => c.id === updated.id ? updated : c));
    } else {
      const created = await apiFetch<CalendarRecord>(`/accounts/${accountId}/calendars`, {
        method: "POST", body: JSON.stringify(data),
      });
      setCalendars(prev => [...prev, created]);
    }
    setEditCal(null);
  };

  const handleDeleteCal = async (calId: number) => {
    await apiFetch(`/accounts/${accountId}/calendars/${calId}`, { method: "DELETE" });
    setCalendars(prev => prev.filter(c => c.id !== calId));
    if (filterCalId === String(calId)) setFilterCalId("all");
  };

  const todayApts = useMemo(() => appointments.filter(a => isSameDay(parseISO(a.date), new Date())), [appointments]);
  const upcomingApts = useMemo(() => appointments.filter(a => {
    const d = parseISO(a.date);
    return d >= new Date() && !isSameDay(d, new Date()) && a.status !== "cancelled";
  }).slice(0, 5), [appointments]);

  const selectedAptCal = selectedApt ? calendars.find(c => c.id === selectedApt.calendarId) : undefined;

  if (loading) {
    return (
      <div className="-m-6 h-[calc(100vh-4rem)] flex items-center justify-center text-muted-foreground">
        <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading calendar...
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="-m-6 h-[calc(100vh-4rem)] flex overflow-hidden bg-background">

        {/* ── Left Sidebar ──────────────────────────────────────────────── */}
        <div className="w-60 flex-shrink-0 border-r border-border flex flex-col overflow-hidden">
          {/* New event button */}
          <div className="p-3 border-b border-border">
            <Button className="w-full gap-2" onClick={() => { setEditApt(null); setDefaultNewDate(new Date()); setShowCreateApt(true); }}>
              <Plus className="w-4 h-4" /> New Appointment
            </Button>
          </div>

          {/* Mini calendar stats */}
          <div className="p-3 border-b border-border">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Today</div>
            {todayApts.length === 0 ? (
              <p className="text-xs text-muted-foreground">No appointments today</p>
            ) : (
              <div className="space-y-1.5">
                {todayApts.map(a => {
                  const cal = calendars.find(c => c.id === a.calendarId);
                  return (
                    <button
                      key={a.id}
                      className="w-full text-left text-xs p-2 rounded-md hover:bg-muted transition-colors"
                      onClick={() => setSelectedApt(a)}
                    >
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: cal?.color || "#3B82F6" }} />
                        <span className="font-medium truncate">{a.serviceType}</span>
                      </div>
                      <div className="text-muted-foreground mt-0.5 ml-3.5">{a.time} · {a.contactName}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Upcoming */}
          {upcomingApts.length > 0 && (
            <div className="p-3 border-b border-border">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Upcoming</div>
              <div className="space-y-1.5">
                {upcomingApts.map(a => {
                  const cal = calendars.find(c => c.id === a.calendarId);
                  return (
                    <button
                      key={a.id}
                      className="w-full text-left text-xs p-2 rounded-md hover:bg-muted transition-colors"
                      onClick={() => setSelectedApt(a)}
                    >
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: cal?.color || "#3B82F6" }} />
                        <span className="font-medium truncate">{a.serviceType}</span>
                      </div>
                      <div className="text-muted-foreground mt-0.5 ml-3.5">{format(parseISO(a.date), "MMM d")} · {a.contactName}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* My Calendars */}
          <div className="flex-1 overflow-y-auto p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">My Calendars</span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => { setEditCal(null); setShowCreateCal(true); }}>
                    <Plus className="w-3.5 h-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>New Calendar</TooltipContent>
              </Tooltip>
            </div>
            <div className="space-y-0.5">
              {/* All */}
              <button
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors ${filterCalId === "all" ? "bg-muted font-medium" : "hover:bg-muted/50"}`}
                onClick={() => setFilterCalId("all")}
              >
                <div className="w-3 h-3 rounded-full bg-slate-400" />
                <span className="flex-1 text-left truncate">All Calendars</span>
                <Badge variant="secondary" className="text-xs h-4">{appointments.length}</Badge>
              </button>
              {/* Per calendar */}
              {calendars.map(cal => {
                const count = appointments.filter(a => a.calendarId === cal.id).length;
                return (
                  <div key={cal.id} className={`group flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors ${filterCalId === String(cal.id) ? "bg-muted font-medium" : "hover:bg-muted/50"}`}>
                    <button className="flex items-center gap-2 flex-1 min-w-0 text-left" onClick={() => setFilterCalId(String(cal.id))}>
                      <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: cal.color }} />
                      <span className="flex-1 truncate">{cal.name}</span>
                      {count > 0 && <Badge variant="secondary" className="text-xs h-4">{count}</Badge>}
                    </button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                          <MoreHorizontal className="w-3 h-3" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setLocation(`/accounts/${accountId}/settings/calendar`)}>
                          <Settings className="w-4 h-4 mr-2" /> Calendar Settings
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive" onClick={() => handleDeleteCal(cal.id)}>
                          <Trash2 className="w-4 h-4 mr-2" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom actions */}
          <div className="p-3 border-t border-border space-y-0.5">
            <button
              className="w-full flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors p-2 rounded hover:bg-muted"
              onClick={() => setLocation(`/accounts/${accountId}/settings/calendar`)}
            >
              <Settings className="w-3.5 h-3.5" />
              Calendar Settings
            </button>
            <button
              className="w-full flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors p-2 rounded hover:bg-muted"
              onClick={() => setLocation(`/accounts/${accountId}/settings/calendar?tab=connections`)}
            >
              <Link2 className="w-3.5 h-3.5" />
              Connect Google / Outlook
            </button>
          </div>
        </div>

        {/* ── Main Area ─────────────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Top bar */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-border flex-shrink-0">
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => navigate(-1)}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => navigate(1)}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
            <Button variant="outline" size="sm" className="h-8" onClick={() => setCurrentDate(new Date())}>Today</Button>
            <h2 className="text-base font-semibold flex-1">{dateLabel}</h2>
            <div className="flex items-center gap-1 bg-muted rounded-md p-0.5">
              {(["month", "week", "day"] as CalView[]).map(v => (
                <Button
                  key={v}
                  variant={view === v ? "default" : "ghost"}
                  size="sm"
                  className={`h-7 px-3 text-xs capitalize ${view === v ? "" : "hover:bg-transparent"}`}
                  onClick={() => setView(v)}
                >
                  {v}
                </Button>
              ))}
            </div>
            <Button size="sm" className="h-8 gap-1.5" onClick={() => { setEditApt(null); setDefaultNewDate(new Date()); setShowCreateApt(true); }}>
              <Plus className="w-4 h-4" /> New
            </Button>
          </div>

          {/* Calendar view */}
          {view === "month" && (
            <MonthView
              currentDate={currentDate}
              appointments={appointments}
              calendars={calendars}
              onDayClick={handleDayClick}
              onAptClick={handleAptClick}
              filterCalId={filterCalId}
            />
          )}
          {view === "week" && (
            <WeekView
              currentDate={currentDate}
              appointments={appointments}
              calendars={calendars}
              onSlotClick={handleSlotClick}
              onAptClick={handleAptClick}
              filterCalId={filterCalId}
              externalEvents={externalEvents}
            />
          )}
          {view === "day" && (
            <DayView
              currentDate={currentDate}
              appointments={appointments}
              calendars={calendars}
              onSlotClick={handleSlotClick}
              onAptClick={handleAptClick}
              filterCalId={filterCalId}
              externalEvents={externalEvents}
            />
          )}
        </div>
      </div>

      {/* ── Dialogs ─────────────────────────────────────────────────────── */}
      <CreateCalendarDialog
        open={showCreateCal}
        onClose={() => { setShowCreateCal(false); setEditCal(null); }}
        onSave={handleCreateCal}
        editCal={editCal}
      />
      <CreateAppointmentDialog
        open={showCreateApt}
        onClose={() => { setShowCreateApt(false); setEditApt(null); }}
        onSave={handleCreateApt}
        calendars={calendars}
        defaultDate={defaultNewDate}
        editApt={editApt}
      />
      <AppointmentDetailSheet
        apt={selectedApt}
        calendar={selectedAptCal}
        open={!!selectedApt}
        onClose={() => setSelectedApt(null)}
        onUpdate={handleUpdateApt}
        onDelete={handleDeleteApt}
      />
    </TooltipProvider>
  );
}
