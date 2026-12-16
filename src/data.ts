import type { Location } from "./types";

// Trip-independent helpers. Trip data itself comes from useTrip() (src/lib/tripContext.tsx).
export interface Coord { lat: number; lng: number }
export const coord = (l: Location | null | undefined): Coord | null =>
  l && typeof l.lat === "number" && typeof l.lng === "number" ? { lat: l.lat, lng: l.lng } : null;

export interface MapLink { url: string; label: string }

const PROVIDERS: [RegExp, string][] = [
  [/(^|\.)amap\.com$/, "Amap"],
  [/(^|\.)google\.[a-z.]+$|(^|\.)goo\.gl$/, "Google Maps"],
];

/** The map button for a location: the sheet's own link (labelled by provider) wins, else a Google Maps search from maps_query. */
export const mapLink = (l: Location | null | undefined): MapLink | null => {
  if (!l || l.maps_link_disabled) return null;
  if (l.link) {
    try {
      const u = new URL(l.link);
      if (u.protocol === "https:" || u.protocol === "http:")
        return { url: u.href, label: PROVIDERS.find(([re]) => re.test(u.hostname))?.[1] ?? "Map" };
    } catch { /* fall through to search */ }
  }
  const url = mapsUrl(l);
  return url ? { url, label: "Google Maps" } : null;
};

export const mapsUrl = (l: Location | null | undefined): string | null => {
  if (!l || l.maps_link_disabled) return null;
  const c = coord(l);
  const q = l.maps_query ?? (c ? `${c.lat},${c.lng}` : null);
  if (!q) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
};
