// Converts a trip planning workbook (.xlsx, "standard sheet format") into src/data/trips/<id>/trip.json.
// Usage: node scripts/import-xlsx.mjs <file.xlsx> [--id <trip-id>] [--title <t>] [--region <r>]
//                                     [--out <trip.json>] [--force] [--dry]
//
// Sheets read (matched by name; everything else, e.g. "Budget", "Notes", backups, is ignored):
//   "Itinerary"            header row starts with "Date". A row with a Date starts a day; following rows with an empty
//                          Date belong to it. City / Accommodation come from the day's first row. Every row becomes one
//                          schedule item (day.items[]) that keeps its own time / note columns verbatim.
//                          Columns: Date | City | Accommodation (night of) | Place / activity | Estimated time spent |
//                                   Estimated arrival | Estimated leaving | Note(s) | Travel note | Location link (optional) | Accommodation link (optional)
//                                   | Metadata (optional JSON string, e.g. {"dayEmoji":"🎂"}; key dayEmoji maps to day.day_emoji)
//   "Flights & Transport"  Leg | Date | Airline / operator | Flight or train no. | Depart (local) | Arrive (local) |
//                          Connection | ... | Price. Flights = rows whose number looks like "CZ362" and whose
//                          times look like "CAN Guangzhou Baiyun T2 11:55 (UTC+8)".
//   "Hotels"               City | Hotel | Dates ("Check-in Sat 26 Dec 2026 ..., check-out Tue 29 Dec 2026 ... N nights")
//                          | Room | ... | Booking details | Price
//   "* Places"             (optional) Place | Assigned day | Type | Notes: used only to derive each place's category.
//
// Rules: nothing is guessed. Anything that cannot be parsed is an ERROR (nothing is written). Fields the sheet cannot
// supply (category, lat/lng) fall back to "other" / maps_query only; run `npm run geocode` for coordinates.
// Privacy: booking / confirmation / PNR / e-ticket numbers, passenger names and seat numbers are never copied.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { readXlsx } from "./lib/xlsx.mjs";

const SCHEMA_VERSION = "2.0.0"; // keep in sync with the data files / schema/trip.schema.json
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(n);
const opt = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null);
const file = argv.find((a, i) => !a.startsWith("--") && !(i > 0 && ["--id", "--title", "--region", "--out"].includes(argv[i - 1])));
if (!file) { console.error("Usage: node scripts/import-xlsx.mjs <file.xlsx> [--id <trip-id>] [--title t] [--region r] [--out path] [--force] [--dry]"); process.exit(2); }

const errors = [], warnings = [], notes = [];
const err = (m) => errors.push(m);
const pad = (n) => String(n).padStart(2, "0");
const str = (v) => (v == null ? "" : String(v).replace(/\r/g, "").trim());

// ---------- dates ----------
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const iso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDaysIso = (s, n) => iso(new Date(Date.parse(`${s}T00:00:00Z`) + n * 86400000));
const diffDaysIso = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const weekdayOf = (s) => WEEKDAYS[new Date(`${s}T00:00:00Z`).getUTCDay()];
/** "Sat 26 Dec 2026" | Excel serial -> { date: ISO, wd: "Saturday"|null } or null. */
function parseDate(v) {
  if (typeof v === "number") return { date: iso(new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000)), wd: null };
  const m = str(v).match(/(?:([A-Za-z]{3})[a-z]*,?\s+)?(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{4})/);
  if (!m || !MONTHS[m[3].toLowerCase()]) return null;
  return { date: `${m[4]}-${pad(MONTHS[m[3].toLowerCase()])}-${pad(+m[2])}`, wd: m[1] ?? null };
}
const findDate = (s) => parseDate(str(s))?.date ?? null;

// ---------- sheet helpers ----------
const book = readXlsx(file);
const sheet = (name) => book.sheets.find((s) => s.name.trim().toLowerCase() === name.toLowerCase());
const norm = (s) => str(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Header-driven table: finds the first row whose first non-empty cell equals `first`, maps columns by header aliases. */
function table(sh, first, cols) {
  if (!sh) return null;
  const hi = sh.rows.findIndex((r) => norm(r.find((c) => c != null)) === norm(first));
  if (hi < 0) return null;
  const header = sh.rows[hi].map(norm);
  const idx = {};
  for (const [key, aliases] of Object.entries(cols)) {
    const i = header.findIndex((h) => aliases.map(norm).includes(h));
    if (i >= 0) idx[key] = i;
  }
  return { idx, rows: sh.rows.slice(hi + 1).map((r, k) => ({ r, line: hi + 2 + k })), get: (r, key) => (idx[key] == null ? null : r[idx[key]] ?? null) };
}
const stripAbout = (s) => str(s).replace(/^about\s+/i, "");
/** Optional Itinerary Metadata cell: JSON object string. Spreadsheet key dayEmoji -> trip.json day_emoji. */
function parseDayMetadata(raw, where) {
  const s = str(raw);
  if (!s) return {};
  let obj;
  try { obj = JSON.parse(s); }
  catch { err(`${where}: Metadata is not valid JSON: ${s}`); return {}; }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) { err(`${where}: Metadata must be a JSON object`); return {}; }
  if (obj.dayEmoji == null) return {};
  if (typeof obj.dayEmoji !== "string") { err(`${where}: Metadata dayEmoji must be a string`); return {}; }
  const emoji = obj.dayEmoji.trim();
  return emoji ? { day_emoji: emoji } : {};
}

// ---------- Itinerary ----------
const itSheet = sheet("Itinerary");
if (!itSheet) { console.error(`No "Itinerary" sheet. Found: ${book.sheets.map((s) => s.name).join(", ")}`); process.exit(1); }
const it = table(itSheet, "Date", {
  date: ["Date"], city: ["City"], acc: ["Accommodation (night of)", "Accommodation"], item: ["Place / activity", "Place", "Activity"],
  spent: ["Estimated time spent"], arrive: ["Estimated arrival"], leave: ["Estimated leaving"],
  note: ["Note", "Notes"], travel: ["Travel Note", "Travel notes"], link: ["Location link", "Map link", "Link"], acclink: ["Accommodation link", "Hotel link"],
  meta: ["Metadata", "Meta"],
});
for (const k of ["date", "city", "acc", "item"]) if (it?.idx[k] == null) err(`Itinerary: missing column for "${k}"`);
if (errors.length) fail();

const rawDays = [];
for (const { r, line } of it.rows) {
  const item = str(it.get(r, "item"));
  const dv = it.get(r, "date");
  if (dv != null && str(dv) !== "") {
    const pd = parseDate(dv);
    if (!pd) { err(`Itinerary row ${line}: cannot parse date "${dv}"`); continue; }
    if (pd.wd && weekdayOf(pd.date).slice(0, 3).toLowerCase() !== pd.wd.slice(0, 3).toLowerCase()) err(`Itinerary row ${line}: "${dv}" - ${pd.date} is a ${weekdayOf(pd.date)}`);
    rawDays.push({ date: pd.date, city: str(it.get(r, "city")), acc: str(it.get(r, "acc")), rows: [], accLinks: new Set(), meta: "", line });
  } else if (!rawDays.length) { if (r.some((c) => c != null)) warnings.push(`Itinerary row ${line}: before first dated row, ignored`); continue; }
  const d = rawDays[rawDays.length - 1];
  const al = str(it.get(r, "acclink"));
  if (al) d.accLinks.add(al); // may sit on any row of the day, even a "Check in" row
  const meta = str(it.get(r, "meta"));
  if (meta) {
    if (d.meta && d.meta !== meta) err(`Itinerary row ${line}: Metadata disagrees with earlier Metadata for ${d.date}`);
    else d.meta = meta;
  }
  if (item) d.rows.push({ item, spent: str(it.get(r, "spent")), arrive: str(it.get(r, "arrive")), leave: str(it.get(r, "leave")), note: str(it.get(r, "note")), travel: str(it.get(r, "travel")), link: str(it.get(r, "link")), line });
}
if (!rawDays.length) err("Itinerary: no dated rows");
rawDays.forEach((d, i) => {
  if (i && diffDaysIso(rawDays[i - 1].date, d.date) !== 1) err(`Itinerary: ${d.date} does not follow ${rawDays[i - 1].date} (days must be consecutive)`);
  if (!d.city) err(`Itinerary ${d.date}: empty City`);
});

// ---------- Places sheets (category lookup) ----------
const CATEGORY_RULES = [
  [/theme park|amusement/, "theme_park"],
  [/cathedral|church|temple|shrine|mosque|monastery/, "shrine_temple"],
  [/museum|gallery/, "museum"],
  [/shopping|market|mall|nightlife|pedestrian|street/, "shopping"],
  [/\bpark\b|garden|scenic area|island|lake|ice and snow/, "park"],
  [/mountain|hot spring|forest|gorge|waterfall/, "nature"],
  [/landmark|palace|forbidden city|great wall|square|theatre|theater|architecture|attraction|tower|castle|snowman/, "attraction"],
  [/station|airport/, "transit_hub"],
  [/cafe|coffee/, "cafe"],
];
const categoryFromText = (t) => CATEGORY_RULES.find(([re]) => re.test(t.toLowerCase()))?.[1] ?? null;
const words = (s) => new Set(str(s).toLowerCase().replace(/[()（）,，.]/g, " ").split(/\s+/).filter(Boolean));
const subset = (a, b) => [...a].every((w) => b.has(w));
const placeInfo = [];
for (const sh of book.sheets.filter((s) => /\bplaces$/i.test(s.name.trim()))) {
  const t = table(sh, "Place", { name: ["Place"], day: ["Assigned day"], type: ["Type"] });
  if (!t) { warnings.push(`Sheet "${sh.name}": no Place/Type table, skipped`); continue; }
  for (const { r } of t.rows) if (str(t.get(r, "name"))) placeInfo.push({ name: str(t.get(r, "name")), words: words(t.get(r, "name")), type: str(t.get(r, "type")), day: findDate(t.get(r, "day")), sheet: sh.name });
}
function lookupPlace(name, date) {
  const w = words(name);
  const hits = placeInfo.filter((p) => subset(w, p.words) || subset(p.words, w));
  if (hits.length !== 1) return { hit: null, ambiguous: hits.length > 1 };
  if (hits[0].day && hits[0].day !== date) warnings.push(`"${name}": itinerary says ${date}, "${hits[0].sheet}" says ${hits[0].day}`);
  return { hit: hits[0] };
}

// ---------- Flights ----------
const TZ_BY_OFFSET = { "+7": "Asia/Bangkok", "+8": "Asia/Shanghai", "+9": "Asia/Tokyo", "+0": "UTC" };
const offsetOf = (s) => { const m = s.match(/UTC\s*([+-])(\d{1,2})(?::?(\d{2}))?/); return m ? { sign: m[1], h: +m[2], min: +(m[3] ?? 0) } : null; };
const tzName = (o, where) => { const k = `${o.sign}${o.h}`; if (o.min || !TZ_BY_OFFSET[k]) { err(`${where}: no IANA timezone known for UTC${o.sign}${o.h}${o.min ? ":" + pad(o.min) : ""}`); return "UTC"; } return TZ_BY_OFFSET[k]; };
const toUtcMs = (date, time, o) => Date.parse(`${date}T${time}:00Z`) - (o.sign === "+" ? 1 : -1) * (o.h * 60 + o.min) * 60000;

const fl = table(sheet("Flights & Transport"), "Leg", { leg: ["Leg"], date: ["Date"], num: ["Flight or train no."], dep: ["Depart (local)"], arr: ["Arrive (local)"], conn: ["Connection"] });
const legs = [];
if (!fl) warnings.push(`No "Flights & Transport" sheet/table: trip will have no flights`);
else for (const { r, line } of fl.rows) {
  const num = str(fl.get(r, "num")).replace(/\s+/g, "");
  if (!/^[A-Z0-9]{2}\d{1,4}$/.test(num)) continue; // trains, baggage, notes
  const where = `Flights row ${line} (${num})`;
  const date = findDate(fl.get(r, "date"));
  const parse = (v) => { const m = str(v).match(/^([A-Z]{3})\b.*?(\d{1,2}:\d{2})\s*\((UTC[^)]*)\)/); const o = m && offsetOf(m[3]); return m && o ? { iata: m[1], time: m[2].padStart(5, "0"), off: o } : null; };
  const dep = parse(fl.get(r, "dep")), arr = parse(fl.get(r, "arr"));
  const [oc, dc] = str(fl.get(r, "leg")).split("→").map((s) => s.trim());
  if (!date || !dep || !arr || !oc || !dc) { err(`${where}: cannot parse date/depart/arrive/leg`); continue; }
  const dMs = toUtcMs(date, dep.time, dep.off);
  let aDate = date;
  if (toUtcMs(aDate, arr.time, arr.off) < dMs) aDate = addDaysIso(date, 1); // arrival = first local time after departure
  legs.push({ num, date, dep, arr, aDate, oc, dc, conn: str(fl.get(r, "conn")), dMs, line });
}
legs.sort((a, b) => a.dMs - b.dMs);
// chains: consecutive legs where next origin = previous destination are one journey (outbound, then return)
const chains = [];
for (const l of legs) { const c = chains[chains.length - 1]; if (c && c[c.length - 1].arr.iata === l.dep.iata) c.push(l); else chains.push([l]); }
if (chains.length > 2) err(`Flights: ${chains.length} journeys found (${chains.map((c) => c.map((l) => l.num).join("+")).join(", ")}); expected 1 outbound and at most 1 return`);
const flights = [];
chains.slice(0, 2).forEach((chain, ci) => chain.forEach((l) => {
  flights.push({
    id: `fl-${pad(flights.length + 1)}`, direction: ci === 0 ? "outbound" : "return", flight_number: l.num,
    origin: { iata: l.dep.iata, city: l.oc }, destination: { iata: l.arr.iata, city: l.dc },
    departure: { local_datetime: `${l.date}T${l.dep.time}`, timezone: tzName(l.dep.off, `Flights row ${l.line}`) },
    arrival: { local_datetime: `${l.aDate}T${l.arr.time}`, timezone: tzName(l.arr.off, `Flights row ${l.line}`) },
    routing: chain.length > 1 ? "connecting" : "direct",
    ...(l.conn ? { note: l.conn } : {}),
  });
}));

// ---------- Hotels ----------
const ht = table(sheet("Hotels"), "City", { city: ["City"], name: ["Hotel"], dates: ["Dates"], room: ["Room"], booking: ["Booking details"] });
const stays = [];
if (!ht) warnings.push(`No "Hotels" sheet/table: trip will have no stays`);
else for (const { r, line } of ht.rows) {
  const name = str(ht.get(r, "name"));
  if (!name) continue;
  const text = str(ht.get(r, "dates"));
  const m = text.match(/check-?in\s+(.+?)\s*(?:\(|,)[^]*?check-?out\s+(.+?)\s*(?:\(|\.|,)[^]*?(\d+)\s*nights?/i);
  const ci = m && findDate(m[1]), co = m && findDate(m[2]);
  if (!ci || !co) { err(`Hotels row ${line} (${name}): cannot parse check-in/check-out/nights from "${text}"`); continue; }
  const nights = diffDaysIso(ci, co);
  if (nights !== +m[3]) err(`Hotels row ${line} (${name}): says ${m[3]} nights but ${ci} -> ${co} is ${nights}`);
  const room = str(ht.get(r, "room"));
  stays.push({
    name, line, ci, co, nights, room,
    inWin: text.match(/check-?in[^(]*\(([^)]*)\)/i)?.[1]?.trim(), outWin: text.match(/check-?out[^(]*\(([^)]*)\)/i)?.[1]?.trim(),
    addr: str(ht.get(r, "booking")).match(/Address:\s*(.+?)\.\s*(?:Tel|Free|Phone|$)/i)?.[1],
    city: str(ht.get(r, "city")),
    meal_plan: /no meals|room only/i.test(room) ? "room_only" : /half[- ]board/i.test(room) ? "half_board" : null,
  });
}

// ---------- Build days ----------
const matchesStay = (itName, st) => { const a = words(itName), b = words(st.name); return a.size && (subset(a, b) || subset(b, a)); };
const accommodations = stays.sort((a, b) => a.ci.localeCompare(b.ci)).map((st, i) => {
  const dn = rawDays.map((d, k) => [d, k + 1]).filter(([d]) => d.date >= st.ci && d.date < st.co).map(([, n]) => n);
  if (dn.length !== st.nights) err(`Hotel "${st.name}": ${st.ci} -> ${st.co} is not fully inside the itinerary dates (${dn.length}/${st.nights} nights)`);
  for (const [d, n] of rawDays.map((d, k) => [d, k + 1]).filter(([d]) => d.date >= st.ci && d.date < st.co))
    if (!matchesStay(d.acc, st)) err(`Day ${n} (${d.date}): Itinerary accommodation "${d.acc}" does not match hotel "${st.name}" (${st.ci} -> ${st.co})`);
  const city = st.city.replace(/\s*\(.*\)\s*$/, "");
  // hotel link = the "Accommodation link" cells of the days this stay covers; they must all agree
  const links = [...new Set(dn.flatMap((n) => [...rawDays[n - 1].accLinks]))];
  if (links.length > 1) err(`Hotel "${st.name}": ${links.length} different Accommodation links on its days (${links.join(", ")})`);
  let link = null;
  if (links.length === 1) {
    try { const u = new URL(links[0]); if (!/^https?:$/.test(u.protocol)) throw 0; link = u.href; }
    catch { err(`Hotel "${st.name}": Accommodation link is not an http(s) URL: "${links[0]}"`); }
  }
  return {
    id: `stay-${pad(i + 1)}`, name: st.name, city, check_in: st.ci, check_out: st.co,
    ...(st.inWin ? { check_in_window: st.inWin } : {}), ...(st.outWin ? { check_out_window: st.outWin } : {}),
    nights: st.nights, day_numbers: dn, meal_plan: st.meal_plan,
    ...(st.room ? { room: st.room.replace(/\.$/, "") } : {}), ...(st.addr ? { address: st.addr } : {}),
    location: { maps_query: st.addr ? `${st.name}, ${st.addr}` : `${st.name}, ${city}`, ...(link ? { link } : {}) },
  };
});
const stayFor = (date) => accommodations.find((a) => date >= a.check_in && date < a.check_out) ?? null;
const opt$ = (k, v) => (v ? { [k]: v } : {});

const days = rawDays.map((rd, i) => {
  const n = i + 1, id = `d${pad(n)}`;
  const stay = stayFor(rd.date);
  if (!stay && rd.acc && !/^[-–—]$/.test(rd.acc)) err(`Day ${n} (${rd.date}): accommodation "${rd.acc}" has no matching booking in Hotels`);
  const items = [];
  for (const row of rd.rows) {
    const { item: title } = row;
    if (/^check[- ]?in\b/i.test(title)) continue; // the day's hotel card already shows check-in
    if (/^airport$/i.test(title)) { notes.push(`Day ${n}: row "Airport" dropped (flights are shown from the Flights sheet).`); continue; }
    const order = items.length + 1, itemId = `${id}-i${pad(order)}`;
    const common = { id: itemId, order, title, ...opt$("duration", row.spent), ...opt$("note", row.note) };
    if (/^(?:high[- ]speed\s+)?train\b/i.test(title)) {
      // booking lines are never copied; the departure time is lifted onto the item.
      // Keep the sheet's own line breaks so bullet lists stay intact.
      const lines = row.travel.split(/\n/).map((x) => x.trim()).filter(Boolean);
      const depart = row.travel.match(/departs[^.\d]*?(\d{1,2}:\d{2})/i)?.[1];
      const rest = lines.filter((x) => !/booking/i.test(x)).join("\n");
      items.push({ ...common, kind: "train", ...(depart ? { arrive: depart.padStart(5, "0") } : {}), ...opt$("travel_note", rest) });
      continue;
    }
    let link = null;
    if (row.link) {
      try { const u = new URL(row.link); if (!/^https?:$/.test(u.protocol)) throw 0; link = u.href; }
      catch { err(`Itinerary row ${row.line}: "Location link" is not an http(s) URL: "${row.link}"`); }
    }
    const { hit, ambiguous } = lookupPlace(title, rd.date);
    // the place's own name wins; the Places sheet "Type" text is only a fallback
    const category = categoryFromText(title) ?? (hit ? categoryFromText(hit.type) : null) ?? "other";
    if (category === "other") notes.push(`Day ${n}: "${title}" category defaulted to other (${ambiguous ? "matches several Places rows" : "not derivable from the sheet"}).`);
    items.push({ ...common, kind: "place", category, ...opt$("arrive", row.arrive), ...opt$("leave", row.leave), ...opt$("travel_note", row.travel), location: { maps_query: `${title}, ${rd.city}`, ...(link ? { link } : {}) } });
  }
  const meta = parseDayMetadata(rd.meta, `Itinerary ${rd.date} (row ${rd.line})`);
  return {
    id: `day-${pad(n)}`, day_number: n, date: rd.date, weekday: weekdayOf(rd.date), city: rd.city, stay_id: stay?.id ?? null,
    flight_ids: flights.filter((f) => f.departure.local_datetime.slice(0, 10) === rd.date).map((f) => f.id),
    items, location: { maps_query: rd.city },
    ...meta,
  };
});
for (const f of flights)
  if (!days.some((d) => d.flight_ids.includes(f.id))) err(`Flight ${f.flight_number} (${f.departure.local_datetime}) falls outside the itinerary dates`);

// ---------- Trip header ----------
const base = basename(file).replace(/\.xlsx$/i, "");
const title = opt("--title") ?? base.replace(/(\s*\([^)]*\))+\s*$/, "").trim();
const slug = (s) => s.toLowerCase().replace(/&/g, " ").replace(/\btrip\b/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const start = days[0]?.date, end = days.at(-1)?.date;
const id = opt("--id") ?? `${slug(title)}-${start?.slice(0, 4)}`;
const cities = [...new Set(days.map((d) => d.city))];
const outbound = flights.filter((f) => f.direction === "outbound");
if (!outbound.length) err("No outbound flight: home_timezone / destination_timezone cannot be determined");

if (errors.length) fail();

notes.unshift(
  "Generated by scripts/import-xlsx.mjs from the sheets Itinerary, Flights & Transport and Hotels (+ any '* Places' sheets for categories). Budget, Notes and backup sheets are not imported.",
  "Each itinerary row is one day.items[] entry; duration / arrive / leave / note / travel_note are the sheet's own words, unedited.",
  "Locations carry maps_query only until `npm run geocode` adds coordinates.",
  "Booking / confirmation / PNR / e-ticket numbers, passenger names, seat numbers and prices are intentionally not copied.",
  "Flight arrival date = first local time after departure (the sheet only gives arrival times).",
  "Place category is a derived label (keyword rules), not in the source.",
  "'Check in ...' rows are not items: the day's stay card covers them.",
  "Optional Itinerary Metadata cells hold a JSON object string; dayEmoji (trimmed, non-empty) becomes day.day_emoji.",
);
const trip = {
  schema_version: SCHEMA_VERSION,
  meta: { source_file: basename(file), generated_on: new Date().toISOString().slice(0, 10), parse_notes: [...notes, ...warnings.map((w) => `WARNING: ${w}`)] },
  trip: {
    id, title, region: opt("--region") ?? cities.join(" & "), start_date: start, end_date: end,
    day_count: days.length, night_count: days.length - 1,
    home_timezone: outbound[0].departure.timezone, destination_timezone: outbound.at(-1).arrival.timezone,
  },
  flights, stays: accommodations, days,
};

// keep coordinates already added by `npm run geocode` when the place's maps_query is unchanged
const prevFile = resolve(opt("--out") ?? new URL(`../src/data/trips/${id}/trip.json`, import.meta.url).pathname);
if (existsSync(prevFile)) {
  const prev = JSON.parse(readFileSync(prevFile, "utf8"));
  const old = new Map([...prev.stays, ...prev.days, ...prev.days.flatMap((d) => d.items)].map((x) => [x.id, x.location]));
  let kept = 0;
  for (const x of [...trip.stays, ...trip.days, ...trip.days.flatMap((d) => d.items)]) {
    const o = old.get(x.id);
    if (o && typeof o.lat === "number" && o.maps_query === x.location?.maps_query) { x.location.lat = o.lat; x.location.lng = o.lng; kept++; }
  }
  if (kept) console.log(`kept ${kept} geocoded coordinates from the existing file`);
}

const out = resolve(opt("--out") ?? new URL(`../src/data/trips/${id}/trip.json`, import.meta.url).pathname);
for (const w of warnings) console.warn(`warning: ${w}`);
if (flag("--dry")) { console.log(JSON.stringify(trip, null, 2)); process.exit(0); }
if (existsSync(out) && !flag("--force")) { console.error(`${out} exists; pass --force to overwrite.`); process.exit(1); }
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(trip, null, 2) + "\n");
console.log(`wrote ${out}: ${days.length} days, ${flights.length} flights, ${accommodations.length} stays, ${days.reduce((n, d) => n + d.items.length, 0)} items`);
const v = spawnSync(process.execPath, [new URL("./validate.mjs", import.meta.url).pathname, out], { stdio: "inherit" });
process.exit(v.status ?? 1);

function fail() {
  console.error(`\nImport failed (${errors.length} error${errors.length > 1 ? "s" : ""}); nothing written:`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
