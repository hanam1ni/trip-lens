import Ajv from "ajv/dist/2020.js";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { basename, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const schema = JSON.parse(readFileSync(new URL("../schema/trip.schema.json", import.meta.url), "utf8"));
const ajv = new Ajv({ allErrors: true, strict: false });
const validate = ajv.compile(schema);

// With a path argument validate that file; otherwise validate every src/data/trips/<id>/trip.json.
const dir = new URL("../src/data/trips/", import.meta.url);
const files = process.argv[2]
  ? [process.argv[2]]
  : readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && existsSync(new URL(`${e.name}/trip.json`, dir)))
      .map((e) => fileURLToPath(new URL(`${e.name}/trip.json`, dir)));
if (!files.length) { console.error("No trip.json files found."); process.exit(1); }

let failed = false;
for (const file of files) {
  const data = JSON.parse(readFileSync(file, "utf8"));
  const errs = [];
  if (!validate(data)) {
    for (const e of validate.errors) errs.push(`${e.instancePath || "/"} ${e.message} ${JSON.stringify(e.params)}`);
  } else {
    // Referential integrity (beyond JSON Schema)
    const stayIds = new Set(data.stays.map((s) => s.id));
    const flIds = new Set(data.flights.map((f) => f.id));
    const seen = new Set();
    if (data.trip.day_count !== data.days.length) errs.push(`trip.day_count ${data.trip.day_count} != ${data.days.length} days`);
    data.days.forEach((d, i) => {
      if (d.day_number !== i + 1) errs.push(`${d.id}: day_number ${d.day_number}, expected ${i + 1}`);
      if (d.stay_id && !stayIds.has(d.stay_id)) errs.push(`${d.id}: unknown stay_id ${d.stay_id}`);
      for (const f of d.flight_ids) if (!flIds.has(f)) errs.push(`${d.id}: unknown flight id ${f}`);
      for (const it of d.items) {
        if (!it.id.startsWith(`d${String(d.day_number).padStart(2, "0")}-`)) errs.push(`${it.id}: id does not match ${d.id}`);
        if (seen.has(it.id)) errs.push(`duplicate item id ${it.id}`);
        seen.add(it.id);
      }
    });
    for (const s of data.stays)
      for (const n of s.day_numbers) if (data.days[n - 1]?.stay_id !== s.id) errs.push(`${s.id}: day ${n} does not point back to this stay`);
    // Folder name must match trip.id: it is the registry key and the image folder.
    const folder = basename(dirname(file));
    if (process.argv[2] === undefined && data.trip.id !== folder) errs.push(`trip.id "${data.trip.id}" != folder "${folder}"`);
  }
  if (errs.length) { failed = true; console.error(`INVALID ${file}:\n  ${errs.join("\n  ")}`); }
  else console.log(`${basename(dirname(file))}/trip.json valid (schema ${data.schema_version}).`);
}
if (failed) process.exit(1);
