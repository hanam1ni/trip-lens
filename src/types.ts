// Hand-written to match schema/trip.schema.json (v2.0.0) exactly.
export interface Location { lat?: number | null; lng?: number | null; maps_query?: string | null; link?: string; maps_link_disabled?: boolean }
export type LocationField = Location | null | undefined;

export interface Airport { iata: string; city: string }
export interface LocalDateTime { local_datetime: string; timezone: string }
export interface Flight {
  id: string; direction: "outbound" | "return"; flight_number: string;
  origin: Airport; destination: Airport; departure: LocalDateTime; arrival: LocalDateTime;
  routing: "direct" | "connecting";
  /** Layover / baggage remark from the sheet, shown on the leg it follows. */
  note?: string;
}

export interface Stay {
  id: string; name: string; city: string; check_in: string; check_out: string;
  /** Raw window text from the sheet, e.g. "15:00–18:00", "after 14:00", "before 12:00". */
  check_in_window?: string; check_out_window?: string;
  nights: number; day_numbers: number[]; meal_plan: "room_only" | "half_board" | null;
  room?: string; address?: string; location?: LocationField;
}

export type ItemKind = "place" | "train" | "other";
export type PlaceCategory =
  | "museum" | "shopping" | "nature" | "shrine_temple" | "park" | "attraction" | "theme_park" | "transit_hub" | "cafe" | "other";

/** One row of the day's schedule, in sheet order. Time fields are the sheet's own words ("About 11:00", "Full day"). */
export interface Item {
  id: string; order: number; kind: ItemKind; title: string; category?: PlaceCategory;
  /** Estimated time spent. */
  duration?: string; arrive?: string; leave?: string;
  note?: string; travel_note?: string; location?: LocationField;
}

export interface Day {
  id: string; day_number: number; date: string;
  weekday: "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";
  /** City from the sheet's City column (where the day is spent). */
  city: string;
  /** Hotel for the night of this day; null on the last day. */
  stay_id: string | null;
  /** Flights that depart on this day. */
  flight_ids: string[];
  items: Item[];
  location: LocationField;
  /** Optional emoji badge on the Trip list day card (spreadsheet Metadata JSON key `dayEmoji`). */
  day_emoji?: string;
}

export interface Trip {
  schema_version: string;
  meta: { source_file: string; generated_on: string; parse_notes: string[] };
  trip: {
    id: string; title: string; region: string; start_date: string; end_date: string; day_count: number;
    night_count: number; home_timezone: string; destination_timezone: string;
  };
  flights: Flight[]; stays: Stay[]; days: Day[];
}
