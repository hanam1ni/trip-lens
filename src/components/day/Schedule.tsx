import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, DoorOpen, Navigation, Plane } from "lucide-react";
import type { Day, Flight, Item, Stay } from "../../types";
import { useTrip } from "../../lib/tripContext";
import { CATEGORY_ICON, CATEGORY_TONE, KIND_ICON, TAP } from "../../lib/style";
import { clockOf, lowerFirst, present, railLabel, tzLabel } from "../../lib/format";
import { checkoutsOn, dayFlights } from "../../lib/tripState";
import { clockMinutes, deviceInstant, deviceToday, phaseOf, resolveSlots, type SlotPhase } from "../../lib/scheduleTime";
import { useAppNow } from "../../lib/clockContext";
import { Thumb } from "../Thumb";
import { IconTile } from "../ui";
import { NoteText } from "./NoteText";
import { PlaceNote } from "./PlaceNote";
import { card, CardActions, Row, Section } from "./Section";

const DOT: Record<SlotPhase, string> = {
  past: "schedule-dot-past",
  current: "schedule-dot-current schedule-dot-pulse",
  upcoming: "schedule-dot-upcoming",
};

type Rail = "start" | "middle" | "end" | "only";

const railClass = (rail: Rail) =>
  `${rail === "start" || rail === "only" ? " schedule-slot-head" : ""}${rail === "end" || rail === "only" ? " schedule-slot-tail" : ""}`;

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Timeline clock text: keep the sheet time, drop the approximate `~` prefix. */
const timelineTime = (arrive?: string, duration?: string) => railLabel(arrive, duration).replace(/^~/, "");

/** One timeline slot: rail + dot, time, then one or more grouped cards.
 *  Mobile stacks time above the cards; desktop keeps time | rail | cards. */
const Slot = ({ time, phase, rail, children }: { time: string; phase?: SlotPhase; rail: Rail; children: ReactNode }) => (
  <li className={`schedule-slot${phase === "current" ? " schedule-slot-current" : ""}${railClass(rail)}`} aria-current={phase === "current" ? "true" : undefined}>
    <div className={`schedule-time ${phase === "current" ? "text-primary" : "text-muted"}`}>{time}</div>
    <div className="schedule-rail" aria-hidden>
      <span className={`schedule-dot ${phase ? DOT[phase] : "schedule-dot-past"}`} />
    </div>
    <div className="schedule-cards">{children}</div>
  </li>
);

const TimelineCard = ({ phase, children }: { phase?: SlotPhase; children: ReactNode }) => (
  <div className={`${card} min-w-0 ${phase === "current" ? "ring-2 ring-primary" : ""} ${phase === "past" ? "opacity-70" : ""}`}>{children}</div>
);

function CheckoutCard({ stay, phase }: { stay: Stay; phase?: SlotPhase }) {
  return (
    <TimelineCard phase={phase}>
      <Row tile={<IconTile icon={DoorOpen} tone="neutral" />} title={`Check out · ${stay.name}`} meta={stay.check_out_window ?? undefined} />
    </TimelineCard>
  );
}

function FlightCard({ f, phase }: { f: Flight; phase?: SlotPhase }) {
  const [, dep] = f.departure.local_datetime.split("T");
  const [ad, arr] = f.arrival.local_datetime.split("T");
  const nextDay = ad !== f.departure.local_datetime.slice(0, 10);
  return (
    <TimelineCard phase={phase}>
      <Row tile={<IconTile icon={Plane} tone="primary" />}
        title={<>{f.origin.city} <span className="text-muted">→</span> {f.destination.city}</>}
        meta={`${f.flight_number} · ${f.origin.iata} ${dep} ${tzLabel(f.departure.timezone, f.departure.local_datetime.slice(0, 10))} → ${f.destination.iata} ${arr}${nextDay ? " +1" : ""} ${tzLabel(f.arrival.timezone, ad)}`}>
        {f.note && <div className="text-muted">{f.note}</div>}
      </Row>
    </TimelineCard>
  );
}

function ItemCard({ it, phase }: { it: Item; phase?: SlotPhase }) {
  const Icon = it.kind === "place" ? CATEGORY_ICON[it.category ?? "other"] : KIND_ICON[it.kind];
  const tone = it.kind === "place" ? CATEGORY_TONE(it.category ?? "other") : it.kind === "train" ? "primary" : "neutral";
  const duration = present(it.duration), leave = present(it.leave);
  const meta = [duration, leave && `leave ${lowerFirst(leave)}`].filter(Boolean).join(" · ");
  return (
    <TimelineCard phase={phase}>
      <Thumb id={it.id} alt={it.title} />
      <Row tile={<IconTile icon={Icon} tone={tone} />} title={it.title} meta={meta || undefined}>
        {it.note && <NoteText text={it.note} />}
        {it.travel_note && (
          <div className="flex items-start gap-1.5 text-muted">
            <Navigation aria-hidden className="mt-0.5 size-3.5 shrink-0" /><NoteText text={it.travel_note} />
          </div>
        )}
        {it.kind === "place" && (
          <PlaceNote placeName={it.title} actions={<CardActions name={it.title} loc={it.location} />} />
        )}
      </Row>
    </TimelineCard>
  );
}

type Entry =
  | { key: string; kind: "checkout"; stay: Stay; startMin: number | null; endMin: number | null }
  | { key: string; kind: "flight"; flight: Flight; startMin: number | null; endMin: number | null }
  | { key: string; kind: "item"; item: Item; startMin: number | null; endMin: number | null };

type Part = { entry: Entry; phase: SlotPhase };
type Group = { key: string; time: string; phase: SlotPhase; parts: Part[] };

const railFor = (index: number, count: number): Rail => {
  if (count <= 1) return "only";
  if (index === 0) return "start";
  if (index === count - 1) return "end";
  return "middle";
};

const entryTime = (entry: Entry) => {
  if (entry.kind === "checkout") return "Morning";
  if (entry.kind === "flight") {
    const dep = entry.flight.departure.local_datetime.split("T")[1];
    return clockOf(dep) ?? dep;
  }
  return timelineTime(entry.item.arrive, entry.item.duration);
};

/** Untimed rows have no clock or sheet time label of their own. */
const hasOwnTime = (entry: Entry) => entry.kind !== "item" || entryTime(entry) !== "";

const renderCard = ({ entry, phase }: Part) => {
  if (entry.kind === "checkout") return <CheckoutCard key={entry.key} stay={entry.stay} phase={phase} />;
  if (entry.kind === "flight") return <FlightCard key={entry.key} f={entry.flight} phase={phase} />;
  return <ItemCard key={entry.key} it={entry.item} phase={phase} />;
};

const GroupSlot = ({ group, rail }: { group: Group; rail: Rail }) => (
  <Slot time={group.time} phase={group.phase} rail={rail}>
    {group.parts.map(renderCard)}
  </Slot>
);

/** The day as one ordered list: check-out, flights, then the sheet's rows. Hotel is rendered above by StayCard. */
export function Schedule({ day, title = "Schedule" }: { day: Day; title?: string }) {
  const { trip } = useTrip();
  const now = useAppNow();
  const pastId = useId();
  const pastRef = useRef<HTMLLIElement>(null);
  const [showPast, setShowPast] = useState(false);
  const [railPast, setRailPast] = useState(false);
  const [pastSettledOpen, setPastSettledOpen] = useState(false);
  const outs = checkoutsOn(trip, day), flights = dayFlights(trip, day);

  const entries = useMemo<Entry[]>(() => {
    const list: Entry[] = [];
    for (const s of outs) {
      const endMin = clockMinutes(s.check_out_window) ?? 12 * 60;
      list.push({ key: `out-${s.id}`, kind: "checkout", stay: s, startMin: 0, endMin });
    }
    for (const f of flights) {
      const dep = clockOf(f.departure.local_datetime.split("T")[1]) ?? f.departure.local_datetime.split("T")[1];
      const arrDay = f.arrival.local_datetime.slice(0, 10);
      const depDay = f.departure.local_datetime.slice(0, 10);
      const startMin = clockMinutes(dep);
      let endMin = clockMinutes(f.arrival.local_datetime.split("T")[1]);
      if (endMin != null && arrDay !== depDay) endMin += 24 * 60;
      list.push({ key: f.id, kind: "flight", flight: f, startMin, endMin });
    }
    for (const it of day.items) {
      list.push({ key: it.id, kind: "item", item: it, startMin: clockMinutes(it.arrive), endMin: clockMinutes(it.leave) });
    }
    return list;
  }, [day, outs, flights]);

  const today = deviceToday(now);
  const isToday = day.date === today;
  const live = isToday || day.date < today;
  const dayStart = deviceInstant(day.date, "00:00");
  const dayEnd = deviceInstant(day.date, "00:00") + 24 * 60 * 60 * 1000;
  const resolved = resolveSlots(
    entries.map((e) => ({
      start: e.startMin == null ? null : dayStart + e.startMin * 60_000,
      end: e.endMin == null ? null : dayStart + e.endMin * 60_000,
    })),
    dayStart,
    dayEnd,
  );
  const phases = entries.map((_, i) => (live ? phaseOf(resolved[i].start, resolved[i].end, now.getTime()) : "upcoming"));

  const groups = useMemo<Group[]>(() => {
    const list: Group[] = [];
    entries.forEach((entry, i) => {
      const part = { entry, phase: phases[i] };
      if (!list.length || hasOwnTime(entry)) {
        list.push({ key: entry.key, time: entryTime(entry), phase: part.phase, parts: [part] });
        return;
      }
      list[list.length - 1].parts.push(part);
    });
    return list.map((group) => {
      const indexes = group.parts.map((part) => entries.findIndex((entry) => entry.key === part.entry.key));
      const start = Math.min(...indexes.map((i) => resolved[i].start));
      const end = Math.max(...indexes.map((i) => resolved[i].end));
      const phase = live ? phaseOf(start, end, now.getTime()) : "upcoming";
      return { ...group, phase };
    });
  }, [entries, phases, resolved, live, now]);

  // Collapse earlier stops only on the current live day. Past days stay fully expanded.
  const pastGroups = isToday ? groups.filter((group) => group.phase === "past") : [];
  const openGroups = isToday ? groups.filter((group) => group.phase !== "past") : groups;
  const pastCount = pastGroups.reduce((n, group) => n + group.parts.length, 0);

  useEffect(() => {
    if (pastRef.current) pastRef.current.inert = !showPast;
  }, [showPast, pastCount]);

  useEffect(() => {
    if (pastCount === 0) {
      setShowPast(false);
      setRailPast(false);
      setPastSettledOpen(false);
      return;
    }
    if (prefersReducedMotion()) {
      setRailPast(showPast);
      setPastSettledOpen(showPast);
      return;
    }
    if (showPast) {
      setRailPast(true);
      setPastSettledOpen(false);
      const id = window.setTimeout(() => setPastSettledOpen(true), 360);
      return () => window.clearTimeout(id);
    }
    setPastSettledOpen(false);
    const id = window.setTimeout(() => setRailPast(false), 360);
    return () => window.clearTimeout(id);
  }, [showPast, pastCount]);

  if (!entries.length) return null;

  const visibleCount = (railPast ? pastGroups.length : 0) + openGroups.length;

  return (
    <Section title={title}>
      {pastCount > 0 && (
        <button type="button" aria-expanded={showPast} aria-controls={pastId} onClick={() => setShowPast((v) => {
          const next = !v;
          if (next) setRailPast(true);
          return next;
        })}
          className={`flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full bg-primary-soft px-4 text-sm font-semibold text-primary ${TAP}`}>
          <ChevronDown aria-hidden className={`size-4 motion-safe:transition-transform ${showPast ? "rotate-180" : ""}`} />
          {showPast ? "Hide earlier" : `Show ${pastCount} earlier`}
        </button>
      )}
      <ol className="schedule-timeline">
        {pastGroups.length > 0 && (
          <li
            ref={pastRef}
            id={pastId}
            className={`schedule-past${pastSettledOpen ? " schedule-past-settled" : ""}`}
            data-open={showPast ? "true" : "false"}
            aria-hidden={!showPast}
          >
            <div className="schedule-past-clip">
              <ol className="schedule-past-stack">
                {pastGroups.map((group, i) => {
                  const rail = railPast ? railFor(i, visibleCount) : railFor(i, pastGroups.length);
                  return <GroupSlot key={group.key} group={group} rail={rail} />;
                })}
              </ol>
            </div>
          </li>
        )}
        {openGroups.map((group, i) => {
          const railIndex = (railPast ? pastGroups.length : 0) + i;
          return <GroupSlot key={group.key} group={group} rail={railFor(railIndex, visibleCount || openGroups.length)} />;
        })}
      </ol>
    </Section>
  );
}
