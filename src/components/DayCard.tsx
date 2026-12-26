import { useState, type CSSProperties, type Ref } from "react";
import { Link } from "react-router-dom";
import { Bed, MapPin, Plane, Sunrise, Sunset } from "lucide-react";
import type { Day } from "../types";
import { coord } from "../data";
import { useTrip } from "../lib/tripContext";
import { fmtDate } from "../lib/format";
import { dayFlights, isFreeDay, routeLabel } from "../lib/tripState";
import { sunTimes } from "../lib/sun";
import { TAP } from "../lib/style";
import { Weather } from "./Weather";
import { placeIds } from "./Thumb";
import { SnowArt } from "./ui";

const OVERLAY_SHADOW = "[text-shadow:0_1px_2px_rgb(11_31_61/0.55)]";

/** Trip-list day card: photo (or hero-art) overlay with a compact two-row footer. */
export function DayCard({ day, isToday, linkRef }: { day: Day; isToday: boolean; linkRef?: Ref<HTMLAnchorElement> }) {
  const { trip, stayById, firstPhotoId, photoFor, imgSrc } = useTrip();
  const [bad, setBad] = useState(false);
  const stay = stayById(day.stay_id);
  const title = routeLabel(trip, day);
  const photoId = firstPhotoId(placeIds(day));
  const photo = photoId && !bad ? photoFor(photoId) : undefined;
  const stops = day.items.filter((i) => i.kind === "place").length;
  const flights = dayFlights(trip, day).length;
  const free = isFreeDay(trip, day);
  const c = coord(day.location);
  const sun = c ? sunTimes(c.lat, c.lng, day.date, trip.trip.destination_timezone) : null;
  const emoji = day.day_emoji?.trim() || "";
  return (
    <Link
      to={`/trip/day/${day.day_number}`}
      viewTransition
      ref={linkRef}
      className={`block min-h-[44px] overflow-hidden rounded-3xl bg-surface shadow-card ${TAP} ${isToday ? "ring-2 ring-primary" : "ring-1 ring-line"}`}
    >
      <div className={`relative h-[188px] w-full overflow-hidden bg-paper sm:h-[220px] ${photo ? "" : "hero-art"}`}>
        {photo ? (
          <img
            src={imgSrc(photo)}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setBad(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <>
            <SnowArt />
            {!emoji && (
              <Plane
                aria-hidden
                className="absolute top-[22px] left-[22px] size-11 text-white opacity-[0.92]"
                strokeWidth={1.75}
              />
            )}
          </>
        )}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "linear-gradient(to top, rgba(11, 31, 61, 0.84) 0%, rgba(11, 31, 61, 0.42) 45%, rgba(11, 31, 61, 0) 100%)" }}
        />
        <Weather day={day} frost />
        {(emoji || isToday) && (
          <div className="absolute top-3 left-3 flex items-center gap-1.5">
            {emoji && (
              <span
                aria-label={emoji}
                className="inline-flex size-7 items-center justify-center rounded-full bg-white/90 text-[15px] leading-none shadow-[0_2px_8px_rgb(11_40_90/0.16)] backdrop-blur-[10px]"
              >
                {emoji}
              </span>
            )}
            {isToday && (
              <span className="inline-flex h-7 items-center rounded-full bg-primary px-2.5 text-xs font-bold text-white shadow-[0_2px_8px_rgb(11_40_90/0.16)]">
                Today
              </span>
            )}
          </div>
        )}
        <div className={`absolute inset-x-4 bottom-[13px] text-white ${OVERLAY_SHADOW}`}>
          <div className="text-[11px] font-bold tracking-[0.08em] text-white/90 uppercase">
            <span className="vt-title inline-block" style={{ "--vt": `day-title-${day.day_number}` } as CSSProperties}>
              Day {day.day_number}
            </span>
            {" · "}
            {day.weekday.slice(0, 3)} {fmtDate(day.date)}
          </div>
          <div className="mt-[3px] text-[23px] leading-[1.15] font-extrabold tracking-[-0.02em] break-words">{title}</div>
        </div>
      </div>

      <div className="px-4 pt-3 pb-[13px]">
        {stay && (
          <div className="flex items-start gap-1.5">
            <Bed aria-hidden className="mt-[1px] size-[15px] shrink-0 text-secondary" strokeWidth={2.25} />
            <span className="text-[12.5px] leading-[1.35] font-semibold text-ink [text-wrap:balance]">{stay.name}</span>
          </div>
        )}
        <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] font-medium text-muted ${stay ? "mt-1.5" : ""}`}>
          {free ? (
            <span className="inline-flex items-center gap-1 font-bold text-primary">Free day</span>
          ) : (
            <>
              {flights > 0 && (
                <span className="inline-flex items-center gap-1 font-bold text-primary">
                  <Plane aria-hidden className="size-3.5" strokeWidth={2.25} />
                  {flights} {flights === 1 ? "flight" : "flights"}
                </span>
              )}
              {flights > 0 && stops > 0 && <span aria-hidden>·</span>}
              {stops > 0 && (
                <span className="inline-flex items-center gap-1 font-bold text-primary">
                  <MapPin aria-hidden className="size-3.5" strokeWidth={2.25} />
                  {stops} {stops === 1 ? "stop" : "stops"}
                </span>
              )}
            </>
          )}
          {sun && (free || flights > 0 || stops > 0) && <span aria-hidden>·</span>}
          {sun && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Sunrise aria-hidden className="size-[13px] text-accent-ink" strokeWidth={2.25} />
              {sun.sunrise} – {sun.sunset}
              <Sunset aria-hidden className="size-[13px] text-accent-ink" strokeWidth={2.25} />
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
