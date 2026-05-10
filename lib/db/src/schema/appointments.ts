import { pgTable, text, serial, timestamp, integer, real, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const calendarsTable = pgTable("calendars", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  name: text("name").notNull(),
  slug: text("slug"),
  type: text("type").notNull().default("personal"),
  description: text("description"),
  color: text("color").notNull().default("#3B82F6"),
  slotDuration: integer("slot_duration").notNull().default(60),
  teamMembers: jsonb("team_members").notNull().default([]),
  settings: jsonb("settings").notNull().default({}),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCalendarSchema = createInsertSchema(calendarsTable).omit({ id: true, createdAt: true });
export type InsertCalendar = z.infer<typeof insertCalendarSchema>;
export type Calendar = typeof calendarsTable.$inferSelect;

export const appointmentsTable = pgTable("appointments", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  calendarId: integer("calendar_id"),
  contactId: integer("contact_id"),
  contactName: text("contact_name").notNull(),
  serviceType: text("service_type").notNull(),
  date: text("date").notNull(),
  time: text("time").notNull(),
  status: text("status").notNull().default("confirmed"),
  value: real("value").notNull().default(0),
  assignedTo: text("assigned_to"),
  address: text("address"),
  location: text("location"),
  duration: integer("duration").notNull().default(60),
  notes: text("notes"),
  cancelReason: text("cancel_reason"),
  startDatetime: timestamp("start_datetime", { withTimezone: true }),
  endDatetime: timestamp("end_datetime", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAppointmentSchema = createInsertSchema(appointmentsTable).omit({ id: true, createdAt: true });
export type InsertAppointment = z.infer<typeof insertAppointmentSchema>;
export type Appointment = typeof appointmentsTable.$inferSelect;

export const calendarConnectionsTable = pgTable("calendar_connections", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  provider: text("provider").notNull(),
  email: text("email").notNull(),
  displayName: text("display_name"),
  status: text("status").notNull().default("active"),
  syncedAt: timestamp("synced_at", { withTimezone: true }),
  settings: jsonb("settings").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export type CalendarConnection = typeof calendarConnectionsTable.$inferSelect;

export const calendarExternalEventsTable = pgTable("calendar_external_events", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  connectionId: integer("connection_id").notNull(),
  externalId: text("external_id").notNull(),
  title: text("title").notNull(),
  calendarName: text("calendar_name").notNull(),
  startDatetime: timestamp("start_datetime", { withTimezone: true }).notNull(),
  endDatetime: timestamp("end_datetime", { withTimezone: true }).notNull(),
  isAllDay: boolean("is_all_day").notNull().default(false),
  location: text("location"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export type CalendarExternalEvent = typeof calendarExternalEventsTable.$inferSelect;
