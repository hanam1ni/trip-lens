import {
  Bell, Coffee, FerrisWheel, Landmark, MapPin, Mountain, ShoppingBag, Star, TrainFront, Trees, type LucideIcon,
} from "lucide-react";
import type { ItemKind, PlaceCategory } from "../types";

export const CATEGORY_ICON: Record<PlaceCategory, LucideIcon> = {
  museum: Landmark, shopping: ShoppingBag, nature: Mountain, shrine_temple: Bell, park: Trees,
  attraction: Star, theme_park: FerrisWheel, transit_hub: TrainFront, cafe: Coffee, other: MapPin,
};
export const KIND_ICON: Record<Exclude<ItemKind, "place">, LucideIcon> = { train: TrainFront, other: MapPin };

/** Tint family for icon tiles and pills. Cobalt (`primary`/`accent`) is reserved for the 10% accent role. */
export type Tone = "primary" | "accent" | "secondary" | "neutral";
export const TONE: Record<Tone, string> = {
  primary: "bg-primary-soft text-primary",
  accent: "bg-accent-soft text-accent-ink",
  secondary: "bg-secondary-soft text-secondary",
  neutral: "bg-neutral-soft text-ink",
};
/** Category tiles stay in the slate family; tonal steps replace former rainbow hues. */
export const CATEGORY_TONE = (c: PlaceCategory): Tone =>
  ["nature", "park", "attraction", "theme_park"].includes(c) ? "secondary" : "neutral";

/** Press feedback for tappable cards/buttons (motion-safe only). */
export const TAP = "motion-safe:transition-transform motion-safe:duration-150 motion-safe:active:scale-[0.98]";
/** Snow-white card on alabaster: slate hairline, soft shadow. */
export const CARD = "rounded-3xl bg-surface p-4 shadow-card ring-1 ring-line";
/** Pill buttons. */
export const BTN_PRIMARY = `inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white shadow-card ${TAP}`;
export const BTN_SOFT = `inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary-soft px-5 text-sm font-semibold text-primary ${TAP}`;
/** Map colours: Leaflet writes these into SVG attributes, so they can't be CSS variables. Keep in sync with index.css. */
export const MAP_ROUTE = "#4e5d6c";
