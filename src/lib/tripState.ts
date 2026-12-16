import type { Day, Flight, Stay, Trip } from "../types";
import { diffDays, fmtLocalDT, todayIn } from "./format";

export type Phase = "pre" | "during" | "post";

export function tripState(trip: Trip, today = todayIn(trip.trip.destination_timezone)) {
  const { start_date, end_date } = trip.trip;
  const phase: Phase = today < start_date ? "pre" : today > end_date ? "post" : "during";
  const current = phase === "during" ? trip.days.find((d) => d.date === today) : undefined;
  const next = phase === "pre" ? trip.days[0] : current ? trip.days.find((d) => d.day_number === current.day_number + 1) : undefined;
  return { phase, today, current, next, daysUntil: Math.max(0, diffDays(today, start_date)) };
}

export const dayFlights = (trip: Trip, day: Day): Flight[] =>
  day.flight_ids.map((id) => trip.flights.find((f) => f.id === id)).filter((f): f is Flight => !!f);

export const isFreeDay = (trip: Trip, day: Day) => !day.items.length && !day.flight_ids.length && !trip.stays.some((s) => s.check_out === day.date);

/** "Harbin → Beijing" when the day moves between cities (previous day's city, or flight origin/destination), else just the city. */
export function routeLabel(trip: Trip, day: Day): string {
  const fl = dayFlights(trip, day);
  const prev = trip.days.find((d) => d.day_number === day.day_number - 1);
  const from = prev?.city ?? fl[0]?.origin.city ?? day.city;
  const to = fl.at(-1)?.destination.city ?? day.city;
  return from === to ? day.city : `${from} → ${to}`;
}

/** Stays that end on this day (check-out in the morning). */
export const checkoutsOn = (trip: Trip, day: Day): Stay[] => trip.stays.filter((s) => s.check_out === day.date);

export interface HeadsUpEvent { key: string; icon: string; text: string }

export function headsUpFor(trip: Trip, day: Day): HeadsUpEvent[] {
  const ev: HeadsUpEvent[] = [];
  for (const f of dayFlights(trip, day))
    ev.push({
      key: f.id, icon: "✈️",
      text: `${f.flight_number} · departs ${fmtLocalDT(f.departure.local_datetime, f.departure.timezone)} · arrives ${fmtLocalDT(f.arrival.local_datetime, f.arrival.timezone)}`,
    });
  for (const s of checkoutsOn(trip, day))
    ev.push({ key: `out-${s.id}`, icon: "🧳", text: `Check out · ${s.name}${s.check_out_window ? ` (${s.check_out_window})` : ""}` });
  for (const s of trip.stays.filter((s) => s.day_numbers[0] === day.day_number))
    ev.push({ key: `in-${s.id}`, icon: "🛏", text: `Check in · ${s.name}${s.check_in_window ? ` (${s.check_in_window})` : ""}` });
  return ev;
}
