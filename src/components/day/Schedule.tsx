import type { ReactNode } from "react";
import { DoorOpen, Navigation, Plane } from "lucide-react";
import type { Day, Flight, Item, Stay } from "../../types";
import { useTrip } from "../../lib/tripContext";
import { CATEGORY_ICON, CATEGORY_TONE, KIND_ICON } from "../../lib/style";
import { lowerFirst, present, railLabel, tzLabel } from "../../lib/format";
import { checkoutsOn, dayFlights } from "../../lib/tripState";
import { Thumb } from "../Thumb";
import { IconTile } from "../ui";
import { NoteText } from "./NoteText";
import { card, CardActions, Row, Section } from "./Section";

/** One timeline row: time on the left, card on the right. */
const Slot = ({ time, children }: { time: string; children: ReactNode }) => (
  <li className="flex gap-3">
    <div className="w-14 shrink-0 pt-4 text-right text-xs leading-tight font-bold text-muted tabular-nums">{time}</div>
    <div className={`${card} min-w-0 flex-1`}>{children}</div>
  </li>
);

function CheckoutRow({ stay }: { stay: Stay }) {
  return (
    <Slot time="Morning">
      <Row tile={<IconTile icon={DoorOpen} tone="neutral" />} title={`Check out · ${stay.name}`} meta={stay.check_out_window ?? undefined} />
    </Slot>
  );
}

function FlightRow({ f }: { f: Flight }) {
  const [, dep] = f.departure.local_datetime.split("T");
  const [ad, arr] = f.arrival.local_datetime.split("T");
  const nextDay = ad !== f.departure.local_datetime.slice(0, 10);
  return (
    <Slot time={dep}>
      <Row tile={<IconTile icon={Plane} tone="primary" />}
        title={<>{f.origin.city} <span className="text-muted">→</span> {f.destination.city}</>}
        meta={`${f.flight_number} · ${f.origin.iata} ${dep} ${tzLabel(f.departure.timezone, f.departure.local_datetime.slice(0, 10))} → ${f.destination.iata} ${arr}${nextDay ? " +1" : ""} ${tzLabel(f.arrival.timezone, ad)}`}>
        {f.note && <div className="text-muted">{f.note}</div>}
      </Row>
    </Slot>
  );
}

function ItemRow({ it }: { it: Item }) {
  const Icon = it.kind === "place" ? CATEGORY_ICON[it.category ?? "other"] : KIND_ICON[it.kind];
  const tone = it.kind === "place" ? CATEGORY_TONE(it.category ?? "other") : it.kind === "train" ? "primary" : "neutral";
  const duration = present(it.duration), leave = present(it.leave);
  const meta = [duration, leave && `leave ${lowerFirst(leave)}`].filter(Boolean).join(" · ");
  return (
    <Slot time={railLabel(it.arrive, it.duration)}>
      <Thumb id={it.id} alt={it.title} />
      <Row tile={<IconTile icon={Icon} tone={tone} />} title={it.title} meta={meta || undefined}>
        {it.note && <NoteText text={it.note} />}
        {it.travel_note && (
          <div className="flex items-start gap-1.5 text-muted">
            <Navigation aria-hidden className="mt-0.5 size-3.5 shrink-0" /><NoteText text={it.travel_note} />
          </div>
        )}
        {it.kind === "place" && <CardActions name={it.title} loc={it.location} />}
      </Row>
    </Slot>
  );
}

/** The day as one ordered list: check-out, flights, then the sheet's rows. Hotel is rendered above by StayCard. */
export function Schedule({ day, title = "Schedule" }: { day: Day; title?: string }) {
  const { trip } = useTrip();
  const outs = checkoutsOn(trip, day), flights = dayFlights(trip, day);
  if (!outs.length && !flights.length && !day.items.length) return null;
  return (
    <Section title={title}>
      <ol className="space-y-3">
        {outs.map((s) => <CheckoutRow key={`out-${s.id}`} stay={s} />)}
        {flights.map((f) => <FlightRow key={f.id} f={f} />)}
        {day.items.map((it) => <ItemRow key={it.id} it={it} />)}
      </ol>
    </Section>
  );
}
