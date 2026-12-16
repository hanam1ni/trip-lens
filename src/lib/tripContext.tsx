import { createContext, useContext, useMemo, type ReactNode } from "react";
import { findTrip } from "../trips";
import type { Day, Flight, Stay, Trip } from "../types";

export interface TripCtx {
  id: string;
  trip: Trip;
  stayById: (id: string | null) => Stay | undefined;
  flightById: (id: string) => Flight | undefined;
  dayByNumber: (n: number) => Day | undefined;
  /** Thumbnail file name for an item id, if the trip has one. */
  photoFor: (id: string) => string | undefined;
  firstPhotoId: (ids: string[]) => string | undefined;
  /** URL of a thumbnail file (images are namespaced per trip: ids like d01-i01 repeat across trips). */
  imgSrc: (file: string) => string;
}

const Ctx = createContext<TripCtx | null>(null);

export function TripProvider({ tripId, children }: { tripId: string; children: ReactNode }) {
  const value = useMemo<TripCtx>(() => {
    const { id, trip, images } = findTrip(tripId);
    const photoFor = (i: string) => images[i];
    return {
      id, trip, photoFor,
      stayById: (s) => (s ? trip.stays.find((x) => x.id === s) : undefined),
      flightById: (f) => trip.flights.find((x) => x.id === f),
      dayByNumber: (n) => trip.days.find((d) => d.day_number === n),
      firstPhotoId: (ids) => ids.find((i) => images[i]),
      imgSrc: (file) => `${import.meta.env.BASE_URL}images/${id}/${file}`,
    };
  }, [tripId]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTrip(): TripCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useTrip must be used inside <TripProvider>");
  return c;
}
