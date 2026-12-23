import type { CSSProperties } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, Bed, ChevronLeft, ChevronRight, ListChecks, MapPin, Star } from "lucide-react";
import { coord } from "../data";
import { useTrip } from "../lib/tripContext";
import { Weather } from "../components/Weather";
import { SunTimes } from "../components/SunTimes";
import { DayMap, PIN_BG, type DayPoint } from "../components/DayMap";
import { TopBar } from "../components/TopBar";
import { Hero, Sheet } from "../components/Hero";
import { placeIds } from "../components/Thumb";
import { Pill } from "../components/ui";
import { card, Section } from "../components/day/Section";
import { StayCard } from "../components/day/StayCard";
import { Schedule } from "../components/day/Schedule";
import { FreeDay } from "../components/day/FreeDay";
import { TAP } from "../lib/style";
import { fmtDate, todayIn } from "../lib/format";
import { useAppNow } from "../lib/clockContext";
import { isFreeDay, routeLabel, tripState } from "../lib/tripState";
import { setNavDir } from "../lib/motion";

const navBtn = `flex size-11 items-center justify-center rounded-full bg-surface text-ink shadow-float ${TAP}`;
const Legend = ({ k, icon: I, label }: { k: keyof typeof PIN_BG; icon: typeof MapPin; label: string }) => (
  <span className="inline-flex items-center gap-1.5">
    <span className="flex size-5 items-center justify-center rounded-full" style={{ background: PIN_BG[k], color: "#fff" }}><I aria-hidden className="size-3" strokeWidth={2.5} /></span>{label}
  </span>
);

export function DayPage() {
  const { trip, stayById, dayByNumber } = useTrip();
  const now = useAppNow();
  const n = Number(useParams().n);
  const day = dayByNumber(n);
  if (!day) return <Navigate to="/trip" replace />;
  const stay = stayById(day.stay_id);
  const prev = dayByNumber(n - 1), next = dayByNumber(n + 1);
  const isToday = tripState(trip, todayIn(trip.trip.destination_timezone, now)).current?.day_number === n;
  const route = routeLabel(trip, day);
  const stops = day.items.filter((i) => i.kind === "place").length;

  const pts: DayPoint[] = [];
  for (const p of day.items) { const c = coord(p.location); if (c) pts.push({ id: p.id, name: p.title, at: c, kind: "place" }); }
  const hc = coord(stay?.location);
  if (stay && hc) pts.push({ id: stay.id, name: stay.name, at: hc, kind: "hotel" });

  return (
    <>
      <TopBar>
        <Link to="/trip" viewTransition className={navBtn} aria-label="Back to Trip"><ArrowLeft aria-hidden className="size-5" /></Link>
        <span className="text-sm font-semibold text-muted">Day {day.day_number} of {trip.trip.day_count}</span>
        <div className="flex gap-2">
          {prev ? <Link to={`/trip/day/${prev.day_number}`} viewTransition onClick={() => setNavDir("prev")} className={navBtn} aria-label={`Previous day, Day ${prev.day_number}`}><ChevronLeft aria-hidden className="size-5" /></Link>
            : <span className="size-11" />}
          {next ? <Link to={`/trip/day/${next.day_number}`} viewTransition onClick={() => setNavDir("next")} className={navBtn} aria-label={`Next day, Day ${next.day_number}`}><ChevronRight aria-hidden className="size-5" /></Link>
            : <span className="size-11" />}
        </div>
      </TopBar>

      <main className="mx-auto max-w-3xl space-y-6 px-4 pt-1 pb-[calc(var(--tabbar-h)+2rem)]">
        <div>
          <Hero ids={placeIds(day)} alt={route} />
          <Sheet>
            <div className="flex flex-wrap gap-1.5">
              {isToday && <Pill icon={Star} tone="solid-accent">Today</Pill>}
              {stops > 0 && <Pill icon={ListChecks} tone="secondary">{stops} {stops === 1 ? "stop" : "stops"}</Pill>}
            </div>
            <h1 className="text-[26px] leading-tight font-extrabold tracking-tight">
              <span className="vt-title inline-block" style={{ "--vt": `day-title-${day.day_number}` } as CSSProperties}>Day {day.day_number}</span>
              <span className="font-semibold text-muted"> · {day.weekday.slice(0, 3)} {fmtDate(day.date)}</span>
            </h1>
            <p className="flex items-center gap-2 font-semibold"><MapPin aria-hidden className="size-4 shrink-0 text-primary" />{route}</p>
            <div className="space-y-2 rounded-2xl bg-paper p-3"><Weather day={day} full /><SunTimes day={day} /></div>
          </Sheet>
        </div>

        <StayCard day={day} />

        {isFreeDay(trip, day) ? <FreeDay /> : <Schedule day={day} />}

        {pts.length > 0 && (
          <Section title="Map">
            <div className={`${card} space-y-3 p-2`}>
              <DayMap pts={pts} />
              <p className="flex flex-wrap gap-x-4 gap-y-1 px-2 pb-1 text-xs font-medium text-muted">
                <Legend k="place" icon={MapPin} label="Places" /><Legend k="hotel" icon={Bed} label="Hotel" />
              </p>
            </div>
          </Section>
        )}
      </main>
    </>
  );
}
