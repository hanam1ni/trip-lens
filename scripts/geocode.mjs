// One-off build-time geocoder (NOT used at runtime). Uses Nominatim (OSM), max 1 req/sec.
// Usage: node scripts/geocode.mjs --trip <id> [--force] [--dry] [--radius <km>]
// Fills `location.lat/lng` for each day (city centre), stay and place item in src/data/trips/<id>/trip.json.
// Nothing is guessed: a result is accepted only if it lies within --radius km (default 100) of its city centre.
// Anything not found stays with maps_query only and is listed at the end.
import { readFileSync, writeFileSync } from "node:fs";

const arg = (n) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : null);
const TRIP_ID = arg("--trip");
if (!TRIP_ID) { console.error("Usage: node scripts/geocode.mjs --trip <id> [--force] [--dry] [--radius km]"); process.exit(2); }
const FILE = new URL(`../src/data/trips/${TRIP_ID}/trip.json`, import.meta.url);
const UA = "trip-lens-geocoder/0.2 (one-off personal trip planner)";
const force = process.argv.includes("--force"), dry = process.argv.includes("--dry");
const RADIUS = Number(arg("--radius") ?? 100);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const trip = JSON.parse(readFileSync(FILE, "utf8"));
const hasCoord = (l) => l && typeof l.lat === "number" && typeof l.lng === "number";
const km = (a, b) => {
  const rad = (x) => (x * Math.PI) / 180, dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

async function search(q) {
  await sleep(1100);
  const r = await fetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q, format: "jsonv2", limit: "5", "accept-language": "en" })}`, { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(`Nominatim ${r.status} for "${q}"`);
  return (await r.json()).map((x) => ({ lat: +x.lat, lng: +x.lon, name: x.display_name }));
}

/** "Sun Island (太阳岛)" -> ["Sun Island, Harbin", "太阳岛, Harbin", "Sun Island (太阳岛), Harbin"] */
function variants(title, city) {
  const paren = title.match(/\(([^)]*)\)/)?.[1];
  const bare = title.replace(/\s*\([^)]*\)/g, "").trim();
  const cjk = [...title.matchAll(/[㐀-鿿][㐀-鿿·]*/g)].map((m) => m[0]);
  // the Latin part of the parenthetical, e.g. "Zhongyang Dajie" from "(Zhongyang Dajie, 中央大街)"
  const latinParen = paren?.replace(/[㐀-鿿][㐀-鿿·]*/g, "").replace(/^[,，\s]+|[,，\s]+$/g, "");
  return [...new Set([`${bare}, ${city}`, ...(cjk.length ? [`${cjk.at(-1)} ${city}`, `${cjk[0]}`] : []), latinParen ? `${latinParen}, ${city}` : null, `${title}, ${city}`].filter(Boolean))];
}

const report = [], misses = [];
const centre = {};
for (const city of new Set(trip.days.map((d) => d.city))) {
  const hit = (await search(city))[0];
  if (!hit) { misses.push(`city ${city}`); continue; }
  centre[city] = hit;
  report.push(`CITY  ${city} -> ${hit.lat.toFixed(4)},${hit.lng.toFixed(4)} | ${hit.name}`);
}
for (const d of trip.days) if (centre[d.city] && (force || !hasCoord(d.location))) d.location = { ...d.location, lat: +centre[d.city].lat.toFixed(5), lng: +centre[d.city].lng.toFixed(5) };

async function resolve(label, queries, city, target) {
  if (!force && hasCoord(target.location)) return;
  const c = centre[city];
  if (!c) { misses.push(`${label} (no city centre for ${city})`); return; }
  for (const q of queries) {
    const hit = (await search(q)).find((h) => km(h, c) <= RADIUS);
    if (hit) {
      target.location = { ...target.location, lat: +hit.lat.toFixed(5), lng: +hit.lng.toFixed(5) };
      report.push(`OK    ${label} <- "${q}" | ${hit.name} | ${km(hit, c).toFixed(1)} km from ${city}`);
      return;
    }
  }
  misses.push(`${label} (tried: ${queries.join(" | ")})`);
}

for (const s of trip.stays) {
  const bare = s.name.replace(/\s*\([^)]*\)/g, "").trim();
  // a parenthetical like "(within the terminal building of Beijing Daxing International Airport)" names the building it sits in
  const inside = s.name.match(/\(([^)]*)\)/)?.[1]?.replace(/^within( the)?( terminal building of)?\s*/i, "").trim();
  await resolve(`${s.id} ${s.name}`, [...(s.address ? [`${bare}, ${s.address}`] : []), `${bare}, ${s.city}`, ...(s.address ? [s.address] : []), ...(inside ? [inside] : [])], s.city, s);
}
for (const d of trip.days)
  for (const it of d.items) if (it.kind === "place") await resolve(`${it.id} ${it.title}`, variants(it.title, d.city), d.city, it);

console.log(report.join("\n"));
if (misses.length) console.log(`\nNOT FOUND (${misses.length}) - left with maps_query only:\n  ${misses.join("\n  ")}`);
if (dry) console.log("\n--dry: nothing written.");
else { writeFileSync(FILE, JSON.stringify(trip, null, 2) + "\n"); console.log(`\nwrote ${FILE.pathname}`); }
