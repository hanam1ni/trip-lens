import { useState } from "react";
import type { Day } from "../types";
import { useTrip } from "../lib/tripContext";
import { Plane } from "lucide-react";
import { CATEGORY_ICON, CATEGORY_TONE, TONE } from "../lib/style";

/** Day's places in visit order; first one with a manifest photo wins (picks up new photos automatically). */
export const placeIds = (d: Day) => d.items.filter((i) => i.kind === "place").map((i) => i.id);

// Renders a local thumbnail for an item id, or nothing if there is none (or it fails to load).
export function Thumb({ id, alt }: { id: string; alt: string }) {
  const { photoFor, imgSrc } = useTrip();
  const [bad, setBad] = useState(false);
  const m = photoFor(id);
  if (!m || bad) return null;
  return (
    <figure className="mb-3">
      <img src={imgSrc(m)} alt={alt} loading="lazy" decoding="async" onError={() => setBad(true)}
        className="aspect-[16/9] w-full rounded-2xl bg-paper object-cover" />
    </figure>
  );
}

/** Square day thumbnail: first place photo, else a tinted tile with the first place's category icon (plane on flight-only days). */
export function DayThumb({ day, className = "" }: { day: Day; className?: string }) {
  const { photoFor, imgSrc, firstPhotoId } = useTrip();
  const [bad, setBad] = useState(false);
  const id = firstPhotoId(placeIds(day));
  const m = id ? photoFor(id) : undefined;
  if (m && !bad)
    return <img src={imgSrc(m)} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} className={`bg-paper object-cover ${className}`} />;
  const first = day.items.find((i) => i.kind === "place");
  const cat = first?.category ?? "other";
  const I = first ? CATEGORY_ICON[cat] : Plane;
  const tone = first ? CATEGORY_TONE(cat) : "primary";
  return (
    <span aria-hidden className={`flex items-center justify-center ${TONE[tone]} ${className}`}>
      <I className="size-7" strokeWidth={1.75} />
    </span>
  );
}
