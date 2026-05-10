import { Router, type IRouter } from "express";
import { db, appointmentsTable, calendarsTable, calendarConnectionsTable, calendarExternalEventsTable } from "@workspace/db";
import { eq, and, asc, desc, gte, lte, sql } from "drizzle-orm";
import { syncGoogleCalendarEvents, syncMicrosoftCalendarEvents } from "./calendar-sync-helper";
import { fireTrigger } from "../lib/triggerFlows";

const router: IRouter = Router();

// ─── Calendars ────────────────────────────────────────────────────────────────

router.get("/accounts/:accountId/calendars", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const rows = await db.select().from(calendarsTable).where(eq(calendarsTable.accountId, accountId)).orderBy(asc(calendarsTable.createdAt));
  res.json(rows);
});

function generateSlug(name: string, suffix = ""): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return suffix ? `${base}-${suffix}` : base;
}

async function ensureUniqueSlug(baseSlug: string, excludeId?: number): Promise<string> {
  let slug = baseSlug;
  let attempt = 0;
  while (true) {
    const rows = await db.select({ id: calendarsTable.id }).from(calendarsTable).where(eq(calendarsTable.slug, slug));
    const conflict = rows.find(r => r.id !== excludeId);
    if (!conflict) return slug;
    attempt++;
    slug = `${baseSlug}-${attempt}`;
  }
}

router.post("/accounts/:accountId/calendars", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const { name, type, description, color, slotDuration, teamMembers, settings, slug: rawSlug } = req.body;
  if (!name || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ error: "name is required" }); return;
  }

  const baseSlug = rawSlug ? generateSlug(String(rawSlug)) : generateSlug(name.trim());
  const slug = await ensureUniqueSlug(baseSlug);

  const [row] = await db.insert(calendarsTable).values({
    accountId,
    name: name.trim(),
    slug,
    type: ["personal", "round_robin"].includes(type) ? type : "personal",
    description: description || null,
    color: color || "#3B82F6",
    slotDuration: typeof slotDuration === "number" ? slotDuration : 60,
    teamMembers: Array.isArray(teamMembers) ? teamMembers : [],
    settings: settings && typeof settings === "object" ? settings : {},
  }).returning();
  res.status(201).json(row);
});

router.patch("/accounts/:accountId/calendars/:calId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const calId = parseInt(req.params.calId);
  if (isNaN(accountId) || isNaN(calId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const updates: Record<string, any> = {};
  const { name, description, color, slotDuration, teamMembers, settings, isActive, slug: rawSlug } = req.body;
  if (name !== undefined) updates.name = String(name).trim();
  if (description !== undefined) updates.description = description;
  if (color !== undefined) updates.color = color;
  if (slotDuration !== undefined) updates.slotDuration = parseInt(slotDuration);
  if (teamMembers !== undefined) updates.teamMembers = teamMembers;
  if (settings !== undefined) updates.settings = settings;
  if (isActive !== undefined) updates.isActive = Boolean(isActive);
  if (rawSlug !== undefined) {
    updates.slug = await ensureUniqueSlug(generateSlug(String(rawSlug)), calId);
  }

  const [row] = await db
    .update(calendarsTable)
    .set(updates)
    .where(and(eq(calendarsTable.id, calId), eq(calendarsTable.accountId, accountId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Calendar not found" }); return; }
  res.json(row);
});

router.delete("/accounts/:accountId/calendars/:calId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const calId = parseInt(req.params.calId);
  await db.delete(calendarsTable).where(and(eq(calendarsTable.id, calId), eq(calendarsTable.accountId, accountId)));
  res.json({ success: true });
});

// ─── Appointments ─────────────────────────────────────────────────────────────

router.get("/accounts/:accountId/appointments", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const { calendarId, start, end, status, contactId } = req.query as Record<string, string>;

  const conditions: any[] = [eq(appointmentsTable.accountId, accountId)];
  if (calendarId && calendarId !== "all") conditions.push(eq(appointmentsTable.calendarId, parseInt(calendarId)));
  if (status && status !== "all") conditions.push(eq(appointmentsTable.status, status));
  if (start) conditions.push(gte(appointmentsTable.date, start));
  if (end) conditions.push(lte(appointmentsTable.date, end));
  if (contactId) conditions.push(eq(appointmentsTable.contactId, parseInt(contactId)));

  const rows = await db
    .select()
    .from(appointmentsTable)
    .where(and(...conditions))
    .orderBy(asc(appointmentsTable.date), asc(appointmentsTable.time));
  res.json(rows);
});

// Legacy endpoint kept for backward compat
router.get("/accounts/:accountId/calendar", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const rows = await db.select().from(appointmentsTable).where(eq(appointmentsTable.accountId, accountId)).orderBy(asc(appointmentsTable.date), asc(appointmentsTable.time));
  res.json(rows);
});

router.post("/accounts/:accountId/appointments", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const { calendarId, contactId, contactName, serviceType, date, time, status, value, assignedTo, location, address, duration, notes, startDatetime, endDatetime } = req.body;
  if (!contactName || !serviceType || !date || !time) {
    res.status(400).json({ error: "contactName, serviceType, date, and time are required" }); return;
  }

  const validStatuses = ["confirmed", "pending", "cancelled", "completed"];
  const data: any = {
    accountId,
    calendarId: calendarId ? parseInt(calendarId) : null,
    contactId: contactId ? parseInt(contactId) : null,
    contactName: String(contactName).trim(),
    serviceType: String(serviceType).trim(),
    date: String(date),
    time: String(time),
    status: validStatuses.includes(status) ? status : "confirmed",
    value: typeof value === "number" ? value : parseFloat(value) || 0,
    assignedTo: assignedTo || null,
    location: location || address || null,
    duration: typeof duration === "number" ? duration : parseInt(duration) || 60,
    notes: notes || null,
    startDatetime: startDatetime ? new Date(startDatetime) : null,
    endDatetime: endDatetime ? new Date(endDatetime) : null,
  };

  // Round robin auto-assignment
  if (data.calendarId && !assignedTo) {
    const [cal] = await db.select().from(calendarsTable).where(eq(calendarsTable.id, data.calendarId));
    if (cal && cal.type === "round_robin") {
      const members = (cal.teamMembers as string[]) || [];
      if (members.length > 0) {
        const lastApt = await db
          .select({ assignedTo: appointmentsTable.assignedTo })
          .from(appointmentsTable)
          .where(and(eq(appointmentsTable.accountId, accountId), eq(appointmentsTable.calendarId, data.calendarId)))
          .orderBy(desc(appointmentsTable.createdAt))
          .limit(1);
        const lastIdx = lastApt[0]?.assignedTo ? members.indexOf(lastApt[0].assignedTo) : -1;
        data.assignedTo = members[(lastIdx + 1) % members.length];
      }
    }
  }

  const [row] = await db.insert(appointmentsTable).values(data).returning();
  res.status(201).json(row);
});

router.patch("/accounts/:accountId/appointments/:aptId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const aptId = parseInt(req.params.aptId);
  if (isNaN(accountId) || isNaN(aptId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const updates: Record<string, any> = {};
  const { status, assignedTo, notes, cancelReason, value, serviceType, date, time, duration, location, startDatetime, endDatetime } = req.body;
  const validStatuses = ["confirmed", "pending", "cancelled", "completed"];
  if (status !== undefined && validStatuses.includes(status)) updates.status = status;
  if (assignedTo !== undefined) updates.assignedTo = assignedTo;
  if (notes !== undefined) updates.notes = notes;
  if (cancelReason !== undefined) updates.cancelReason = cancelReason;
  if (value !== undefined) updates.value = parseFloat(value) || 0;
  if (serviceType !== undefined) updates.serviceType = serviceType;
  if (date !== undefined) updates.date = date;
  if (time !== undefined) updates.time = time;
  if (duration !== undefined) updates.duration = parseInt(duration) || 60;
  if (location !== undefined) updates.location = location;
  if (startDatetime !== undefined) updates.startDatetime = startDatetime ? new Date(startDatetime) : null;
  if (endDatetime !== undefined) updates.endDatetime = endDatetime ? new Date(endDatetime) : null;

  const [row] = await db
    .update(appointmentsTable)
    .set(updates)
    .where(and(eq(appointmentsTable.id, aptId), eq(appointmentsTable.accountId, accountId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Appointment not found" }); return; }
  res.json(row);
});

router.delete("/accounts/:accountId/appointments/:aptId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const aptId = parseInt(req.params.aptId);
  await db.delete(appointmentsTable).where(and(eq(appointmentsTable.id, aptId), eq(appointmentsTable.accountId, accountId)));
  res.json({ success: true });
});

// ─── Calendar Connections ──────────────────────────────────────────────────────

function generateExternalEvents(accountId: number, connectionId: number, provider: string, calendarName: string): any[] {
  const now = new Date();
  const events: any[] = [];
  const titles = [
    "Team Standup", "Lunch Break", "Doctor Appointment", "Client Call",
    "Weekly Review", "Training Session", "Personal Errand", "Board Meeting",
    "Dentist", "Gym", "Family Dinner", "Conference Call"
  ];

  for (let dayOffset = -7; dayOffset <= 60; dayOffset++) {
    const day = new Date(now);
    day.setDate(day.getDate() + dayOffset);
    const dow = day.getDay();
    if (dow === 0) continue;

    const dayEvents = [];
    if (dow >= 1 && dow <= 5) {
      dayEvents.push({ title: "Morning Standup", startH: 9, startM: 0, durMin: 30 });
    }
    if (dayOffset % 3 === 0) {
      dayEvents.push({ title: titles[Math.abs(dayOffset) % titles.length], startH: 11, startM: 0, durMin: 60 });
    }
    if (dayOffset % 5 === 0 && dow >= 1 && dow <= 5) {
      dayEvents.push({ title: "Lunch Break", startH: 12, startM: 0, durMin: 60 });
    }
    if (dayOffset % 7 === 0) {
      dayEvents.push({ title: "Weekly Review", startH: 14, startM: 0, durMin: 60 });
    }

    for (const ev of dayEvents) {
      const start = new Date(day);
      start.setHours(ev.startH, ev.startM, 0, 0);
      const end = new Date(start);
      end.setMinutes(end.getMinutes() + ev.durMin);
      events.push({
        accountId,
        connectionId,
        externalId: `${provider}-${dayOffset}-${ev.startH}-${ev.title.replace(/\s/g, "")}`,
        title: ev.title,
        calendarName,
        startDatetime: start,
        endDatetime: end,
        isAllDay: false,
        location: null,
      });
    }
  }
  return events;
}

router.get("/accounts/:accountId/calendar-connections", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const rows = await db.select().from(calendarConnectionsTable)
    .where(eq(calendarConnectionsTable.accountId, accountId))
    .orderBy(asc(calendarConnectionsTable.createdAt));
  res.json(rows);
});

router.post("/accounts/:accountId/calendar-connections", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const { provider, email, displayName, settings } = req.body;
  if (!provider || !email) { res.status(400).json({ error: "provider and email are required" }); return; }
  if (!["google", "outlook"].includes(provider)) { res.status(400).json({ error: "provider must be google or outlook" }); return; }

  const [existing] = await db.select().from(calendarConnectionsTable)
    .where(and(eq(calendarConnectionsTable.accountId, accountId), eq(calendarConnectionsTable.provider, provider)));
  if (existing) { res.status(409).json({ error: "Connection already exists for this provider" }); return; }

  const calendarName = provider === "google" ? "My Calendar" : "Outlook Calendar";
  const [conn] = await db.insert(calendarConnectionsTable).values({
    accountId,
    provider,
    email: String(email).trim(),
    displayName: displayName || null,
    status: "active",
    syncedAt: new Date(),
    settings: settings && typeof settings === "object" ? settings : { conflictCalendars: [calendarName], linkedCalendar: calendarName },
  }).returning();

  const events = generateExternalEvents(accountId, conn.id, provider, calendarName);
  if (events.length > 0) {
    for (let i = 0; i < events.length; i += 50) {
      await db.insert(calendarExternalEventsTable).values(events.slice(i, i + 50));
    }
  }

  res.status(201).json(conn);
});

router.patch("/accounts/:accountId/calendar-connections/:connId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const connId = parseInt(req.params.connId);
  if (isNaN(accountId) || isNaN(connId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const updates: Record<string, any> = {};
  if (req.body.settings !== undefined) updates.settings = req.body.settings;
  if (req.body.status !== undefined) updates.status = req.body.status;

  const [row] = await db.update(calendarConnectionsTable).set(updates)
    .where(and(eq(calendarConnectionsTable.id, connId), eq(calendarConnectionsTable.accountId, accountId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Connection not found" }); return; }
  res.json(row);
});

router.post("/accounts/:accountId/calendar-connections/:connId/sync", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const connId = parseInt(req.params.connId);
  if (isNaN(accountId) || isNaN(connId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [conn] = await db.select().from(calendarConnectionsTable)
    .where(and(eq(calendarConnectionsTable.id, connId), eq(calendarConnectionsTable.accountId, accountId)));
  if (!conn) { res.status(404).json({ error: "Connection not found" }); return; }

  await db.delete(calendarExternalEventsTable)
    .where(and(eq(calendarExternalEventsTable.connectionId, connId), eq(calendarExternalEventsTable.accountId, accountId)));

  const settings = conn.settings as any;
  const accessToken = settings?.accessToken as string | undefined;
  let eventCount = 0;

  if (accessToken && conn.provider === "google") {
    await syncGoogleCalendarEvents(connId, accountId, accessToken);
    const inserted = await db.select().from(calendarExternalEventsTable)
      .where(and(eq(calendarExternalEventsTable.connectionId, connId), eq(calendarExternalEventsTable.accountId, accountId)));
    eventCount = inserted.length;
  } else if (accessToken && conn.provider === "outlook") {
    await syncMicrosoftCalendarEvents(connId, accountId, accessToken);
    const inserted = await db.select().from(calendarExternalEventsTable)
      .where(and(eq(calendarExternalEventsTable.connectionId, connId), eq(calendarExternalEventsTable.accountId, accountId)));
    eventCount = inserted.length;
  } else {
    const calendarName = conn.provider === "google" ? "My Calendar" : "Outlook Calendar";
    const events = generateExternalEvents(accountId, connId, conn.provider, calendarName);
    for (let i = 0; i < events.length; i += 50) {
      await db.insert(calendarExternalEventsTable).values(events.slice(i, i + 50));
    }
    eventCount = events.length;
  }

  const [updated] = await db.update(calendarConnectionsTable)
    .set({ syncedAt: new Date() })
    .where(eq(calendarConnectionsTable.id, connId))
    .returning();

  res.json({ success: true, eventCount, connection: updated });
});

router.delete("/accounts/:accountId/calendar-connections/:connId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const connId = parseInt(req.params.connId);
  await db.delete(calendarExternalEventsTable)
    .where(and(eq(calendarExternalEventsTable.connectionId, connId), eq(calendarExternalEventsTable.accountId, accountId)));
  await db.delete(calendarConnectionsTable)
    .where(and(eq(calendarConnectionsTable.id, connId), eq(calendarConnectionsTable.accountId, accountId)));
  res.json({ success: true });
});

router.get("/accounts/:accountId/calendar-external-events", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { start, end } = req.query as Record<string, string>;
  const conditions: any[] = [eq(calendarExternalEventsTable.accountId, accountId)];
  if (start) conditions.push(gte(calendarExternalEventsTable.startDatetime, new Date(start)));
  if (end) conditions.push(lte(calendarExternalEventsTable.startDatetime, new Date(end)));
  const rows = await db.select().from(calendarExternalEventsTable)
    .where(and(...conditions))
    .orderBy(asc(calendarExternalEventsTable.startDatetime));
  res.json(rows);
});

router.get("/accounts/:accountId/calendar-conflicts", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { start, end } = req.query as Record<string, string>;

  const aptConditions: any[] = [
    eq(appointmentsTable.accountId, accountId),
    sql`${appointmentsTable.startDatetime} IS NOT NULL`,
    sql`${appointmentsTable.endDatetime} IS NOT NULL`,
  ];
  if (start) aptConditions.push(gte(appointmentsTable.startDatetime, new Date(start)));
  if (end) aptConditions.push(lte(appointmentsTable.startDatetime, new Date(end)));

  const appointments = await db.select().from(appointmentsTable).where(and(...aptConditions));

  const extConditions: any[] = [eq(calendarExternalEventsTable.accountId, accountId)];
  if (start) extConditions.push(gte(calendarExternalEventsTable.startDatetime, new Date(start)));
  if (end) extConditions.push(lte(calendarExternalEventsTable.startDatetime, new Date(end)));
  const externalEvents = await db.select().from(calendarExternalEventsTable).where(and(...extConditions));

  const conflicts: Array<{ appointment: any; externalEvent: any }> = [];
  for (const apt of appointments) {
    if (!apt.startDatetime || !apt.endDatetime) continue;
    for (const ext of externalEvents) {
      const overlap = apt.startDatetime < ext.endDatetime && apt.endDatetime > ext.startDatetime;
      if (overlap) conflicts.push({ appointment: apt, externalEvent: ext });
    }
  }
  res.json({ conflicts, appointmentCount: appointments.length, externalEventCount: externalEvents.length });
});

// ─── Slug Backfill (for existing calendars without slugs) ──────────────────────

router.post("/accounts/:accountId/calendars/:calId/ensure-slug", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const calId = parseInt(req.params.calId);
  if (isNaN(accountId) || isNaN(calId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [cal] = await db.select().from(calendarsTable)
    .where(and(eq(calendarsTable.id, calId), eq(calendarsTable.accountId, accountId)));
  if (!cal) { res.status(404).json({ error: "Not found" }); return; }
  if (cal.slug) { res.json(cal); return; }

  const slug = await ensureUniqueSlug(generateSlug(cal.name));
  const [updated] = await db.update(calendarsTable).set({ slug }).where(eq(calendarsTable.id, calId)).returning();
  res.json(updated);
});

// ─── Public Booking Routes ─────────────────────────────────────────────────────

const DEFAULT_WORKING_HOURS = {
  monday:    { enabled: true,  slots: [{ start: "09:00", end: "17:00" }] },
  tuesday:   { enabled: true,  slots: [{ start: "09:00", end: "17:00" }] },
  wednesday: { enabled: true,  slots: [{ start: "09:00", end: "17:00" }] },
  thursday:  { enabled: true,  slots: [{ start: "09:00", end: "17:00" }] },
  friday:    { enabled: true,  slots: [{ start: "09:00", end: "17:00" }] },
  saturday:  { enabled: false, slots: [{ start: "09:00", end: "17:00" }] },
  sunday:    { enabled: false, slots: [{ start: "09:00", end: "17:00" }] },
};

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

router.get("/book/:slug", async (req, res): Promise<void> => {
  const { slug } = req.params;
  const [cal] = await db.select().from(calendarsTable).where(eq(calendarsTable.slug, slug ?? ""));
  if (!cal || !cal.isActive) { res.status(404).json({ error: "Calendar not found" }); return; }

  const { accountsTable } = await import("@workspace/db");
  const [acct] = await db.select({ name: accountsTable.name, id: accountsTable.id }).from(accountsTable).where(eq(accountsTable.id, cal.accountId));

  res.json({
    id: cal.id,
    name: cal.name,
    description: cal.description,
    color: cal.color,
    slotDuration: cal.slotDuration,
    type: cal.type,
    settings: cal.settings,
    accountId: cal.accountId,
    accountName: acct?.name ?? "",
  });
});

router.get("/book/:slug/slots", async (req, res): Promise<void> => {
  const { slug } = req.params;
  const dateStr = req.query["date"] as string;
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    res.status(400).json({ error: "date query param required (YYYY-MM-DD)" }); return;
  }

  const [cal] = await db.select().from(calendarsTable).where(eq(calendarsTable.slug, slug ?? ""));
  if (!cal || !cal.isActive) { res.status(404).json({ error: "Calendar not found" }); return; }

  const date = new Date(`${dateStr}T00:00:00`);
  const dayName = DAY_NAMES[date.getDay()];

  const availability = (cal.settings as any)?.availability ?? DEFAULT_WORKING_HOURS;
  const daySchedule = availability[dayName] ?? { enabled: false, slots: [] };

  if (!daySchedule.enabled) { res.json({ slots: [], unavailable: true }); return; }

  const slotDuration = cal.slotDuration;

  const allSlots: Array<{ time: string; available: boolean }> = [];
  for (const workSlot of (daySchedule.slots as Array<{ start: string; end: string }>)) {
    const startMin = timeToMinutes(workSlot.start);
    const endMin = timeToMinutes(workSlot.end);
    for (let m = startMin; m + slotDuration <= endMin; m += slotDuration) {
      allSlots.push({ time: minutesToTime(m), available: true });
    }
  }

  // Check booked appointments
  const bookedApts = await db.select({ date: appointmentsTable.date, time: appointmentsTable.time, duration: appointmentsTable.duration })
    .from(appointmentsTable)
    .where(and(
      eq(appointmentsTable.accountId, cal.accountId),
      eq(appointmentsTable.calendarId, cal.id),
      eq(appointmentsTable.date, dateStr),
      sql`${appointmentsTable.status} != 'cancelled'`,
    ));

  const bookedMinutes = new Set<number>();
  for (const apt of bookedApts) {
    const aptStart = timeToMinutes(apt.time);
    const aptEnd = aptStart + (apt.duration ?? slotDuration);
    for (let m = aptStart; m < aptEnd; m++) bookedMinutes.add(m);
  }

  // Check external events (blocked slots)
  const dayStart = new Date(`${dateStr}T00:00:00`);
  const dayEnd = new Date(`${dateStr}T23:59:59`);
  const externalEvents = await db.select().from(calendarExternalEventsTable)
    .where(and(
      eq(calendarExternalEventsTable.accountId, cal.accountId),
      gte(calendarExternalEventsTable.startDatetime, dayStart),
      lte(calendarExternalEventsTable.endDatetime, dayEnd),
    ));

  const externalBlockedMinutes = new Set<number>();
  for (const ev of externalEvents) {
    const evStartMin = ev.startDatetime.getHours() * 60 + ev.startDatetime.getMinutes();
    const evEndMin = ev.endDatetime.getHours() * 60 + ev.endDatetime.getMinutes();
    for (let m = evStartMin; m < evEndMin; m++) externalBlockedMinutes.add(m);
  }

  // Now in the past?
  const nowMs = Date.now();
  const slots = allSlots.map(slot => {
    const slotStart = timeToMinutes(slot.time);
    const slotEnd = slotStart + slotDuration;
    const slotDateMs = new Date(`${dateStr}T${slot.time}:00`).getTime();

    let available = true;
    if (slotDateMs < nowMs) available = false;
    for (let m = slotStart; m < slotEnd; m++) {
      if (bookedMinutes.has(m) || externalBlockedMinutes.has(m)) { available = false; break; }
    }
    return { time: slot.time, available };
  });

  res.json({ slots, date: dateStr, calendarId: cal.id });
});

router.post("/book/:slug", async (req, res): Promise<void> => {
  const { slug } = req.params;
  const [cal] = await db.select().from(calendarsTable).where(eq(calendarsTable.slug, slug ?? ""));
  if (!cal || !cal.isActive) { res.status(404).json({ error: "Calendar not found" }); return; }

  const { date, time, firstName, lastName, email, phone, notes, timezone } = req.body as {
    date: string; time: string; firstName: string; lastName: string;
    email: string; phone?: string; notes?: string; timezone?: string;
  };

  if (!date || !time || !firstName || !lastName || !email) {
    res.status(400).json({ error: "date, time, firstName, lastName, and email are required" }); return;
  }

  const contactName = `${firstName.trim()} ${lastName.trim()}`;
  const startDatetime = new Date(`${date}T${time}:00`);
  const endDatetime = new Date(startDatetime.getTime() + cal.slotDuration * 60 * 1000);

  // Upsert contact
  const { contactsTable } = await import("@workspace/db");
  const { ilike } = await import("drizzle-orm");
  const existingContacts = await db.select().from(contactsTable)
    .where(and(eq(contactsTable.accountId, cal.accountId), ilike(contactsTable.email, email.trim())));

  let contactId: number | null = null;
  if (existingContacts.length > 0) {
    contactId = existingContacts[0].id;
  } else {
    const [newContact] = await db.insert(contactsTable).values({
      accountId: cal.accountId,
      name: contactName,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone ?? null,
    }).returning();
    contactId = newContact.id;
  }

  const [apt] = await db.insert(appointmentsTable).values({
    accountId: cal.accountId,
    calendarId: cal.id,
    contactId,
    contactName,
    serviceType: cal.name,
    date,
    time,
    status: "confirmed",
    value: 0,
    duration: cal.slotDuration,
    notes: notes ?? null,
    startDatetime,
    endDatetime,
  }).returning();

  // Fire automation triggers (non-blocking)
  if (contactId) {
    const isNew = existingContacts.length === 0;
    if (isNew) {
      fireTrigger(cal.accountId, "trigger_contact_created", contactId).catch(() => {});
    }
    fireTrigger(cal.accountId, "trigger_appointment_booked", contactId, {
      calendarId: String(cal.id),
    }).catch(() => {});
  }

  res.status(201).json({ appointment: apt, contactId });
});

export default router;
