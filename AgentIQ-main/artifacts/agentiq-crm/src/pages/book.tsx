import { useState, useEffect, useCallback } from "react";
import { useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Clock, CalendarDays, ChevronLeft, ChevronRight, CheckCircle2, Globe, ArrowLeft } from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CalendarInfo {
  id: number;
  name: string;
  description?: string;
  color: string;
  slotDuration: number;
  type: string;
  accountName: string;
  accountId: number;
}

interface TimeSlot {
  time: string;
  available: boolean;
}

type BookingStep = "datetime" | "form" | "confirmed";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatTime(t: string): string {
  const [h, m] = t.split(":").map(Number);
  const ampm = (h ?? 0) < 12 ? "AM" : "PM";
  const h12 = (h ?? 0) === 0 ? 12 : (h ?? 0) > 12 ? (h ?? 0) - 12 : (h ?? 0);
  return `${h12}:${String(m ?? 0).padStart(2, "0")} ${ampm}`;
}

function formatDate(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00`);
  return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

function formatDateShort(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00`);
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getUserTimezone(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return "UTC"; }
}

// ─── Mini Calendar ────────────────────────────────────────────────────────────

function MiniCalendar({ selectedDate, onSelectDate, color }: {
  selectedDate: string | null;
  onSelectDate: (d: string) => void;
  color: string;
}) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = todayIso();

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDow = new Date(viewYear, viewMonth, 1).getDay();

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  };

  const canGoPrev = new Date(viewYear, viewMonth, 1) > new Date(today.getFullYear(), today.getMonth(), 1);

  const MONTH_NAMES = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];
  const DOW = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

  return (
    <div className="select-none w-full">
      <div className="flex items-center justify-between mb-4">
        <button onClick={prevMonth} disabled={!canGoPrev}
          className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="text-sm font-semibold text-gray-900">{MONTH_NAMES[viewMonth]} {viewYear}</span>
        <button onClick={nextMonth}
          className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 mb-1">
        {DOW.map(d => (
          <div key={d} className="text-center text-[10px] font-semibold text-gray-400 py-1">{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {Array.from({ length: firstDow }).map((_, i) => <div key={`e-${i}`} />)}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const dateStr = isoDate(viewYear, viewMonth, day);
          const isPast = dateStr < todayStr;
          const isSelected = dateStr === selectedDate;
          const isToday = dateStr === todayStr;
          return (
            <button
              key={day}
              disabled={isPast}
              onClick={() => onSelectDate(dateStr)}
              className={`
                relative h-9 w-full flex items-center justify-center rounded-full text-sm font-medium transition-all
                ${isPast ? "text-gray-300 cursor-not-allowed" : "hover:bg-gray-100 cursor-pointer"}
                ${isSelected ? "text-white font-bold shadow-sm" : isToday ? "border-2 text-gray-900" : "text-gray-800"}
              `}
              style={isSelected ? { backgroundColor: color } : isToday ? { borderColor: color, color } : {}}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Time Slots Panel ─────────────────────────────────────────────────────────

function TimeSlotsPanel({ slots, loading, selectedTime, onSelectTime, color }: {
  slots: TimeSlot[]; loading: boolean; selectedTime: string | null;
  onSelectTime: (t: string) => void; color: string;
}) {
  const available = slots.filter(s => s.available);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-32">
        <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
      </div>
    );
  }

  if (available.length === 0) {
    return (
      <div className="text-center py-8 text-sm text-gray-400">
        No available slots for this day.
      </div>
    );
  }

  return (
    <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
      {available.map(slot => {
        const isSelected = slot.time === selectedTime;
        return (
          <button
            key={slot.time}
            onClick={() => onSelectTime(slot.time)}
            className={`w-full py-2.5 rounded-lg border text-sm font-medium transition-all ${
              isSelected ? "text-white border-transparent shadow-sm" : "border-gray-200 text-gray-700 hover:border-gray-300 bg-white hover:bg-gray-50"
            }`}
            style={isSelected ? { backgroundColor: color, borderColor: color } : {}}
          >
            {formatTime(slot.time)}
          </button>
        );
      })}
    </div>
  );
}

// ─── Booking Form ─────────────────────────────────────────────────────────────

function BookingForm({ calendar, selectedDate, selectedTime, onSubmit, onBack, submitting }: {
  calendar: CalendarInfo; selectedDate: string; selectedTime: string;
  onSubmit: (data: { firstName: string; lastName: string; email: string; phone: string; notes: string }) => void;
  onBack: () => void; submitting: boolean;
}) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!firstName.trim()) errs.firstName = "First name is required";
    if (!lastName.trim()) errs.lastName = "Last name is required";
    if (!email.trim()) errs.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = "Invalid email";
    return errs;
  };

  const handleSubmit = () => {
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    onSubmit({ firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim(), phone: phone.trim(), notes: notes.trim() });
  };

  const endTime = (() => {
    const [h, m] = selectedTime.split(":").map(Number);
    const totalMin = (h ?? 0) * 60 + (m ?? 0) + calendar.slotDuration;
    const endH = Math.floor(totalMin / 60);
    const endM = totalMin % 60;
    return formatTime(`${String(endH).padStart(2, "0")}:${String(endM).padStart(2, "0")}`);
  })();

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-sm text-gray-600 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
        <CalendarDays className="w-4 h-4 text-gray-400 shrink-0" />
        <span>{formatTime(selectedTime)} – {endTime}, {formatDateShort(selectedDate)}</span>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-sm">First Name <span className="text-red-500">*</span></Label>
          <Input value={firstName} onChange={e => { setFirstName(e.target.value); setErrors(p => ({ ...p, firstName: "" })); }} placeholder="Jane" className={errors.firstName ? "border-red-400" : ""} />
          {errors.firstName && <p className="text-xs text-red-500">{errors.firstName}</p>}
        </div>
        <div className="space-y-1.5">
          <Label className="text-sm">Last Name <span className="text-red-500">*</span></Label>
          <Input value={lastName} onChange={e => { setLastName(e.target.value); setErrors(p => ({ ...p, lastName: "" })); }} placeholder="Smith" className={errors.lastName ? "border-red-400" : ""} />
          {errors.lastName && <p className="text-xs text-red-500">{errors.lastName}</p>}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-sm">Email <span className="text-red-500">*</span></Label>
        <Input type="email" value={email} onChange={e => { setEmail(e.target.value); setErrors(p => ({ ...p, email: "" })); }} placeholder="jane@example.com" className={errors.email ? "border-red-400" : ""} />
        {errors.email && <p className="text-xs text-red-500">{errors.email}</p>}
      </div>

      <div className="space-y-1.5">
        <Label className="text-sm">Phone</Label>
        <Input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+1 (555) 000-0000" />
      </div>

      <div className="space-y-1.5">
        <Label className="text-sm">Additional Information</Label>
        <Textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Is there anything you would like us to know before your appointment?" className="resize-none" rows={3} />
      </div>

      <div className="flex items-start gap-2.5">
        <input type="checkbox" id="consent" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-0.5 w-4 h-4 rounded border-gray-300 accent-blue-600 cursor-pointer" />
        <label htmlFor="consent" className="text-xs text-gray-600 leading-relaxed cursor-pointer">
          I confirm that I want to receive content from this company using any contact information I provide.
        </label>
      </div>

      <div className="flex items-center gap-3 pt-1">
        <Button variant="outline" onClick={onBack} disabled={submitting}>
          <ArrowLeft className="w-4 h-4 mr-1.5" /> Back
        </Button>
        <Button onClick={handleSubmit} disabled={submitting} className="flex-1" style={{ backgroundColor: calendar.color, borderColor: calendar.color }}>
          {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
          Schedule Meeting
        </Button>
      </div>
    </div>
  );
}

// ─── Confirmed Screen ─────────────────────────────────────────────────────────

function ConfirmedScreen({ calendar, selectedDate, selectedTime, guestName }: {
  calendar: CalendarInfo; selectedDate: string; selectedTime: string; guestName: string;
}) {
  const endTime = (() => {
    const [h, m] = selectedTime.split(":").map(Number);
    const totalMin = (h ?? 0) * 60 + (m ?? 0) + calendar.slotDuration;
    const endH = Math.floor(totalMin / 60);
    const endM = totalMin % 60;
    return formatTime(`${String(endH).padStart(2, "0")}:${String(endM).padStart(2, "0")}`);
  })();

  return (
    <div className="flex flex-col items-center text-center py-6 px-4 space-y-5">
      <div className="w-16 h-16 rounded-full flex items-center justify-center" style={{ backgroundColor: `${calendar.color}20` }}>
        <CheckCircle2 className="w-9 h-9" style={{ color: calendar.color }} />
      </div>
      <div>
        <h2 className="text-xl font-bold text-gray-900">You're booked!</h2>
        <p className="text-gray-500 text-sm mt-1">A confirmation has been sent to your email.</p>
      </div>
      <div className="w-full max-w-sm bg-gray-50 border border-gray-200 rounded-xl p-4 text-left space-y-2.5">
        <div className="flex items-center gap-2 text-sm">
          <CalendarDays className="w-4 h-4 text-gray-400 shrink-0" />
          <span className="text-gray-700">{formatDate(selectedDate)}</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Clock className="w-4 h-4 text-gray-400 shrink-0" />
          <span className="text-gray-700">{formatTime(selectedTime)} – {endTime} · {calendar.slotDuration} min</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <div className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: calendar.color }} />
          <span className="text-gray-700">{calendar.name}</span>
        </div>
      </div>
      <p className="text-sm text-gray-500">We look forward to meeting you, <span className="font-medium text-gray-800">{guestName}</span>.</p>
    </div>
  );
}

// ─── Main Book Page ────────────────────────────────────────────────────────────

export function BookPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [calendar, setCalendar] = useState<CalendarInfo | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loadingCalendar, setLoadingCalendar] = useState(true);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  const [step, setStep] = useState<BookingStep>("datetime");
  const [submitting, setSubmitting] = useState(false);
  const [confirmedName, setConfirmedName] = useState("");

  const timezone = getUserTimezone();

  useEffect(() => {
    fetch(`/api/book/${slug}`)
      .then(r => { if (!r.ok) throw new Error("Not found"); return r.json(); })
      .then(data => setCalendar(data))
      .catch(() => setNotFound(true))
      .finally(() => setLoadingCalendar(false));
  }, [slug]);

  const fetchSlots = useCallback(async (date: string) => {
    setLoadingSlots(true);
    setSlots([]);
    setSelectedTime(null);
    try {
      const r = await fetch(`/api/book/${slug}/slots?date=${date}`);
      const data = await r.json() as { slots: TimeSlot[] };
      setSlots(data.slots ?? []);
    } catch { setSlots([]); }
    finally { setLoadingSlots(false); }
  }, [slug]);

  const handleDateSelect = (date: string) => {
    setSelectedDate(date);
    fetchSlots(date);
  };

  const handleTimeSelect = (time: string) => {
    setSelectedTime(time);
  };

  const handleSubmit = async (form: { firstName: string; lastName: string; email: string; phone: string; notes: string }) => {
    if (!selectedDate || !selectedTime) return;
    setSubmitting(true);
    try {
      const r = await fetch(`/api/book/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: selectedDate, time: selectedTime, timezone, ...form }),
      });
      if (!r.ok) throw new Error(await r.text());
      setConfirmedName(`${form.firstName} ${form.lastName}`);
      setStep("confirmed");
    } catch (e: any) {
      alert(e.message || "Failed to book. Please try again.");
    } finally { setSubmitting(false); }
  };

  if (loadingCalendar) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
      </div>
    );
  }

  if (notFound || !calendar) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <CalendarDays className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h1 className="text-xl font-semibold text-gray-700">Calendar not found</h1>
          <p className="text-gray-400 text-sm mt-1">This booking link may have expired or been removed.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 py-10">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden flex flex-col md:flex-row min-h-[520px]">

        {/* Left Panel — Calendar Info */}
        <div className="w-full md:w-72 shrink-0 border-b md:border-b-0 md:border-r border-gray-100 p-6 flex flex-col gap-5">
          <div>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3" style={{ backgroundColor: `${calendar.color}20` }}>
              <CalendarDays className="w-5 h-5" style={{ color: calendar.color }} />
            </div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5">{calendar.accountName}</p>
            <h1 className="text-lg font-bold text-gray-900 leading-snug">{calendar.name}</h1>
            {calendar.description && <p className="text-sm text-gray-500 mt-1.5 leading-relaxed">{calendar.description}</p>}
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Clock className="w-4 h-4 text-gray-400 shrink-0" />
              <span>{calendar.slotDuration} min</span>
            </div>
            {selectedDate && selectedTime && (
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <CalendarDays className="w-4 h-4 text-gray-400 shrink-0" />
                <span>{formatTime(selectedTime)}, {formatDateShort(selectedDate)}</span>
              </div>
            )}
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Globe className="w-4 h-4 text-gray-400 shrink-0" />
              <span className="truncate text-xs">{timezone}</span>
            </div>
          </div>
        </div>

        {/* Right Panel */}
        <div className="flex-1 p-6 overflow-y-auto">
          {step === "confirmed" && selectedDate && selectedTime ? (
            <ConfirmedScreen calendar={calendar} selectedDate={selectedDate} selectedTime={selectedTime} guestName={confirmedName} />
          ) : step === "form" && selectedDate && selectedTime ? (
            <div className="max-w-lg">
              <h2 className="text-base font-semibold text-gray-900 mb-5">Enter Details</h2>
              <BookingForm
                calendar={calendar}
                selectedDate={selectedDate}
                selectedTime={selectedTime}
                onSubmit={handleSubmit}
                onBack={() => setStep("datetime")}
                submitting={submitting}
              />
            </div>
          ) : (
            <div>
              <h2 className="text-base font-semibold text-gray-900 mb-5">Select Date &amp; Time</h2>
              <div className="flex flex-col lg:flex-row gap-6">
                {/* Calendar */}
                <div className="flex-1 min-w-0">
                  <MiniCalendar
                    selectedDate={selectedDate}
                    onSelectDate={handleDateSelect}
                    color={calendar.color}
                  />
                  {selectedDate && (
                    <p className="mt-3 text-xs text-gray-500 text-center">{formatDate(selectedDate)}</p>
                  )}
                </div>

                {/* Time slots */}
                {selectedDate && (
                  <div className="w-full lg:w-44">
                    <div className="text-sm font-medium text-gray-700 mb-3">
                      {slots.filter(s => s.available).length > 0 ? "Available times" : "No availability"}
                    </div>
                    <TimeSlotsPanel
                      slots={slots}
                      loading={loadingSlots}
                      selectedTime={selectedTime}
                      onSelectTime={handleTimeSelect}
                      color={calendar.color}
                    />
                    {selectedTime && (
                      <Button
                        className="w-full mt-4"
                        style={{ backgroundColor: calendar.color, borderColor: calendar.color }}
                        onClick={() => setStep("form")}
                      >
                        Next
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
