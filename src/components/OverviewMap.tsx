import { useEffect, useMemo } from "react";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import { Link } from "react-router-dom";
import { coord, type Coord } from "../data";
import { useTrip } from "../lib/tripContext";
import type { Day, Trip } from "../types";
import { Bed } from "lucide-react";
import { fmtDate } from "../lib/format";
import { MAP_ROUTE } from "../lib/style";
import { Weather } from "./Weather";
import { SunTimes } from "./SunTimes";

export interface PinGroup { key: string; days: Day[]; at: Coord; label: string }

/** Consecutive days sharing the same coordinates merge into one pin. */
export function buildGroups(trip: Trip): PinGroup[] {
  const groups: PinGroup[] = [];
  for (const d of trip.days) {
    const c = coord(d.location);
    if (!c) continue;
    const last = groups[groups.length - 1];
    if (last && last.at.lat === c.lat && last.at.lng === c.lng) last.days.push(d);
    else groups.push({ key: String(d.day_number), days: [d], at: c, label: "" });
  }
  for (const g of groups) {
    const a = g.days[0].day_number, b = g.days[g.days.length - 1].day_number;
    g.label = a === b ? String(a) : `${a}–${b}`;
  }
  return groups;
}

export const groupKeyForDay = (groups: PinGroup[], n: number): string | null =>
  groups.find((g) => g.days.some((d) => d.day_number === n))?.key ?? null;

function icon(g: PinGroup, active: boolean, pulse: boolean) {
  const w = g.label.length > 2 ? 46 : 30;
  return L.divIcon({
    className: "",
    html: `<div class="pin${active ? " pin-active" : ""}${pulse ? " pin-pulse" : ""}" style="background:var(--color-primary);width:${w}px;height:30px">${g.label}</div>`,
    iconSize: [w, 30], iconAnchor: [w / 2, 15], popupAnchor: [0, -15],
  });
}

function Fit({ groups, focus }: { groups: PinGroup[]; focus: string | null }) {
  const map = useMap();
  useEffect(() => {
    // Size is measured after layout so a freshly mounted full-height container doesn't render grey tiles.
    const id = requestAnimationFrame(() => {
      map.invalidateSize();
      if (!groups.length) return;
      map.fitBounds(L.latLngBounds(groups.map((g) => [g.at.lat, g.at.lng] as [number, number])), { padding: [30, 30] });
      const g = groups.find((x) => x.key === focus);
      if (g) map.panTo([g.at.lat, g.at.lng], { animate: false });
    });
    return () => cancelAnimationFrame(id);
  }, [map, groups, focus]);
  return null;
}

export function OverviewMap({ groups, activeKey, today, className }: { groups: PinGroup[]; activeKey: string | null; today: number | null; className?: string }) {
  const { stayById } = useTrip();
  const line = useMemo(() => groups.map((g) => [g.at.lat, g.at.lng] as [number, number]), [groups]);
  const icons = useMemo(
    () => groups.map((g) => icon(g, g.key === activeKey || g.days.some((d) => d.day_number === today), g.key === activeKey)),
    [groups, activeKey, today],
  );
  return (
    <MapContainer center={groups[0] ? [groups[0].at.lat, groups[0].at.lng] : [35, 105]} zoom={groups[0] ? 6 : 4} scrollWheelZoom dragging touchZoom className={className}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Polyline positions={line} pathOptions={{ color: MAP_ROUTE, weight: 3, opacity: 0.85, dashArray: "2 8", lineCap: "round" }} />
      {groups.map((g, i) => (
        <Marker key={g.key} position={[g.at.lat, g.at.lng]} icon={icons[i]}>
          <Popup>
            <div className="min-w-48 space-y-3 divide-y divide-line">
              {g.days.map((d) => (
                <div key={d.id} className="space-y-1 pt-3 text-sm leading-snug first:pt-0">
                  <div className="text-base font-bold">Day {d.day_number} <span className="text-sm font-medium text-muted">· {fmtDate(d.date)}</span></div>
                  <div className="font-medium">{d.city}</div>
                  {stayById(d.stay_id) && <div className="flex items-center gap-1.5 text-xs text-muted"><Bed aria-hidden className="size-3.5 shrink-0" />{stayById(d.stay_id)!.name}</div>}
                  <div><Weather day={d} /></div>
                  <SunTimes day={d} compact />
                  <Link to={`/trip/day/${d.day_number}`} viewTransition className="inline-flex min-h-11 items-center"><span className="rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold !text-white">View day →</span></Link>
                </div>
              ))}
            </div>
          </Popup>
        </Marker>
      ))}
      <Fit groups={groups} focus={activeKey} />
    </MapContainer>
  );
}
