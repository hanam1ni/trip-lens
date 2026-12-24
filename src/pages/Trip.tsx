import { useEffect, useRef } from "react";
import { CalendarDays, Moon } from "lucide-react";
import { useTrip } from "../lib/tripContext";
import { FlightCard } from "../components/FlightCard";
import { TopBar, TopTitle } from "../components/TopBar";
import { DayCard } from "../components/DayCard";
import { Pill } from "../components/ui";
import { fmtDate, todayIn } from "../lib/format";
import { useAppNow } from "../lib/clockContext";
import { tripState } from "../lib/tripState";

const SCROLLED = "trip-lens:trip-scrolled";

export function Trip() {
  const { trip } = useTrip();
  const now = useAppNow();
  const today = tripState(trip, todayIn(trip.trip.destination_timezone, now)).current?.day_number ?? null;
  const todayRef = useRef<HTMLAnchorElement>(null);
  // Scroll today into view once per session; later visits use the restored scroll position.
  useEffect(() => {
    if (!todayRef.current) return;
    try { if (sessionStorage.getItem(SCROLLED)) return; sessionStorage.setItem(SCROLLED, "1"); } catch { /* ignore */ }
    todayRef.current.scrollIntoView({ block: "center" });
  }, []);
  const t = trip.trip;

  return (
    <>
      <TopBar><TopTitle>Trip</TopTitle></TopBar>
      <main className="mx-auto max-w-3xl space-y-6 px-4 pt-1 pb-[calc(var(--tabbar-h)+2rem)]">
        <header className="space-y-2 px-1">
          <h2 className="text-xl leading-tight font-extrabold tracking-tight">{t.title}</h2>
          <div className="flex flex-wrap gap-1.5">
            <Pill icon={CalendarDays} tone="secondary">
              {fmtDate(t.start_date, { day: "numeric", month: "short" })} – {fmtDate(t.end_date, { day: "numeric", month: "short", year: "numeric" })}
            </Pill>
            <Pill icon={Moon} tone="secondary">{t.day_count} days / {t.night_count} nights</Pill>
          </div>
        </header>

        <section aria-label="Flights" className="space-y-3">
          <h2 className="px-1 text-lg font-bold tracking-tight">Flights</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {trip.flights.map((f) => <FlightCard key={f.id} f={f} />)}
          </div>
        </section>

        <section aria-label="Days" className="space-y-3">
          <h2 className="px-1 text-lg font-bold tracking-tight">Days</h2>
          <ul className="space-y-3">
            {trip.days.map((d) => {
              const isToday = d.day_number === today;
              return (
                <li key={d.id}>
                  <DayCard day={d} isToday={isToday} linkRef={isToday ? todayRef : undefined} />
                </li>
              );
            })}
          </ul>
        </section>
      </main>
    </>
  );
}
