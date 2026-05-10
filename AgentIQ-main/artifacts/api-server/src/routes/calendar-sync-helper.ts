import { db, calendarExternalEventsTable } from "@workspace/db";
import { and, eq } from "drizzle-orm";

export async function syncGoogleCalendarEvents(connId: number, accountId: number, accessToken: string): Promise<void> {
  try {
    const now = new Date();
    const timeMin = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const timeMax = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000).toISOString();
    const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}&singleEvents=true&orderBy=startTime&maxResults=250`;
    const resp = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!resp.ok) return;
    const data = await resp.json() as { items?: any[] };
    const items = data.items ?? [];
    const events = items
      .filter((ev: any) => ev.start?.dateTime && ev.end?.dateTime)
      .map((ev: any) => ({
        accountId,
        connectionId: connId,
        externalId: ev.id as string,
        title: (ev.summary as string) || "Busy",
        calendarName: "Google Calendar",
        startDatetime: new Date(ev.start.dateTime as string),
        endDatetime: new Date(ev.end.dateTime as string),
        isAllDay: false,
        location: (ev.location as string) || null,
      }));
    if (events.length > 0) {
      for (let i = 0; i < events.length; i += 50) {
        await db.insert(calendarExternalEventsTable).values(events.slice(i, i + 50));
      }
    }
  } catch {
    // Non-fatal
  }
}

export async function syncMicrosoftCalendarEvents(connId: number, accountId: number, accessToken: string): Promise<void> {
  try {
    const now = new Date();
    const startDateTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const endDateTime = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000).toISOString();
    const url = `https://graph.microsoft.com/v1.0/me/calendarView?startDateTime=${encodeURIComponent(startDateTime)}&endDateTime=${encodeURIComponent(endDateTime)}&$top=250&$select=subject,start,end,location,showAs`;
    const resp = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!resp.ok) return;
    const data = await resp.json() as { value?: any[] };
    const items = (data.value ?? []).filter((ev: any) => ev.showAs !== "free");
    const events = items
      .filter((ev: any) => ev.start?.dateTime && ev.end?.dateTime)
      .map((ev: any) => ({
        accountId,
        connectionId: connId,
        externalId: ev.id as string,
        title: (ev.subject as string) || "Busy",
        calendarName: "Outlook Calendar",
        startDatetime: new Date(ev.start.dateTime as string),
        endDatetime: new Date(ev.end.dateTime as string),
        isAllDay: false,
        location: ev.location?.displayName || null,
      }));
    if (events.length > 0) {
      for (let i = 0; i < events.length; i += 50) {
        await db.insert(calendarExternalEventsTable).values(events.slice(i, i + 50));
      }
    }
  } catch {
    // Non-fatal
  }
}
