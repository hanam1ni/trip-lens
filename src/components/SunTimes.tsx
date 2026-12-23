import { Sunrise, Sunset } from "lucide-react";
import type { Day } from "../types";
import { coord } from "../data";
import { useTrip } from "../lib/tripContext";
import { sunTimes } from "../lib/sun";

/** Sunrise and sunset at the day's area pin, in the trip's destination timezone. */
export function SunTimes({ day, compact = false }: { day: Day; compact?: boolean }) {
  const { trip } = useTrip();
  const c = coord(day.location);
  if (!c) return null;
  const { sunrise, sunset } = sunTimes(c.lat, c.lng, day.date, trip.trip.destination_timezone);
  const icon = compact ? "size-3.5" : "size-4";
  return (
    <p className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 font-medium text-muted ${compact ? "text-xs" : "text-sm"}`}>
      <span className="inline-flex items-center gap-1">
        <Sunrise aria-hidden className={`${icon} text-accent-ink`} strokeWidth={2.25} />
        <span>Sunrise {sunrise}</span>
      </span>
      <span className="inline-flex items-center gap-1">
        <Sunset aria-hidden className={`${icon} text-accent-ink`} strokeWidth={2.25} />
        <span>Sunset {sunset}</span>
      </span>
    </p>
  );
}
