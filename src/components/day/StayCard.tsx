import { Bed, Moon, UtensilsCrossed } from "lucide-react";
import { useTrip } from "../../lib/tripContext";
import type { Day } from "../../types";
import { fmtDate, titleCase } from "../../lib/format";
import { Thumb } from "../Thumb";
import { IconTile, InfoTile, Pill } from "../ui";
import { card, CardActions, Row, Section } from "./Section";

const dm = { weekday: "short", day: "numeric", month: "short" } as const;

/** The hotel for the night of this day, pinned above the schedule. Renders nothing on a day without one. */
export function StayCard({ day, title = "Where we stay" }: { day: Day; title?: string }) {
  const { stayById } = useTrip();
  const stay = stayById(day.stay_id);
  if (!stay) return null;
  const nightX = stay.day_numbers.indexOf(day.day_number) + 1;
  return (
    <Section title={title}>
      <div className={card}>
        <Thumb id={stay.id} alt={stay.name} />
        <Row tile={<IconTile icon={Bed} tone="secondary" />} title={stay.name} meta={stay.city} />
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Pill icon={Moon} tone="secondary">Night {nightX} of {stay.nights}</Pill>
          {stay.meal_plan && <Pill icon={UtensilsCrossed} tone="neutral">{titleCase(stay.meal_plan)}</Pill>}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <InfoTile label="Check-in" sub={stay.check_in_window}>{fmtDate(stay.check_in, dm)}</InfoTile>
          <InfoTile label="Check-out" sub={stay.check_out_window}>{fmtDate(stay.check_out, dm)}</InfoTile>
        </div>
        {(stay.room || stay.address) && (
          <div className="mt-3 space-y-1 text-xs text-muted">
            {stay.room && <div>{stay.room}</div>}
            {stay.address && <div>{stay.address}</div>}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-2">
          <CardActions name={stay.name} loc={stay.location} />
        </div>
      </div>
    </Section>
  );
}
