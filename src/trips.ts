import type { Trip } from "./types";

// Every src/data/trips/<id>/trip.json is a trip; <id> must equal trip.trip.id (checked by scripts/validate.mjs).
// Optional images.json in the same folder maps item id -> file in public/images/<id>/.
const tripFiles = import.meta.glob<Trip>("./data/trips/*/trip.json", { eager: true, import: "default" });
const imageFiles = import.meta.glob<Record<string, string>>("./data/trips/*/images.json", { eager: true, import: "default" });

const idOf = (path: string) => path.split("/").slice(-2)[0];

export interface TripEntry { id: string; trip: Trip; images: Record<string, string> }

export const TRIPS: TripEntry[] = Object.entries(tripFiles)
  .map(([path, trip]) => {
    const id = idOf(path);
    return { id, trip, images: imageFiles[`./data/trips/${id}/images.json`] ?? {} };
  })
  .sort((a, b) => a.trip.trip.start_date.localeCompare(b.trip.trip.start_date));

/** Latest trip by start date; a trip selector can replace this later. */
export const DEFAULT_TRIP_ID = TRIPS[TRIPS.length - 1].id;

export const findTrip = (id: string | null | undefined): TripEntry =>
  TRIPS.find((t) => t.id === id) ?? TRIPS[TRIPS.length - 1];
