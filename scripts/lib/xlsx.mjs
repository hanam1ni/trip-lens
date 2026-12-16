// Minimal, dependency-free .xlsx reader (zip + SpreadsheetML), enough for Excel / Google Sheets exports.
// readXlsx(path) -> { sheets: [{ name, rows: (string|number|boolean|null)[][] }] }
//   - rows are dense arrays indexed by column (A = 0); empty cells are null.
//   - strings are returned as strings, numbers (including date serials) as numbers; formulas give cached values.
//   - merged cells are NOT expanded (value stays in the top-left cell). ZIP64 is not supported.
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";

function unzip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Not a zip/xlsx file (no end-of-central-directory record)");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = new Map();
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("Corrupt zip central directory");
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28), elen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nlen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + csize);
    files.set(name, () => (method === 0 ? raw : method === 8 ? inflateRawSync(raw) : (() => { throw new Error(`Unsupported zip method ${method} for ${name}`); })()));
    p += 46 + nlen + elen + clen;
  }
  return (name) => { const f = files.get(name); return f ? f().toString("utf8") : null; };
}

const decode = (s) =>
  s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, e) =>
    e[0] === "#" ? String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
      : { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[e]);

const attrs = (s) => Object.fromEntries([...s.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)].map((m) => [m[1], decode(m[2])]));

// Concatenated <t> text of an <si>/<is> block, ignoring phonetic (<rPh>) runs.
const textOf = (xml) => [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decode(m[1])).join("");

const colIndex = (ref) => [...ref.match(/^[A-Z]+/)[0]].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

export function readXlsx(path) {
  const read = unzip(readFileSync(path));
  const need = (n) => { const x = read(n); if (x == null) throw new Error(`Missing ${n} in xlsx`); return x; };

  const sstXml = read("xl/sharedStrings.xml");
  const shared = sstXml ? [...sstXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1])) : [];

  const rels = Object.fromEntries([...need("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b([^>]*?)\/?>/g)].map((m) => { const a = attrs(m[1]); return [a.Id, a.Target]; }));
  const sheets = [];
  for (const m of need("xl/workbook.xml").matchAll(/<sheet\b([^>]*?)\/?>/g)) {
    const a = attrs(m[1]);
    const target = rels[a["r:id"]];
    if (!target) throw new Error(`No relationship for sheet "${a.name}"`);
    const xml = need(target.startsWith("/") ? target.slice(1) : `xl/${target}`);
    const rows = [];
    let nextRow = 0;
    for (const rm of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const r = attrs(rm[1]).r ? Number(attrs(rm[1]).r) - 1 : nextRow;
      nextRow = r + 1;
      const row = [];
      for (const cm of (rm[2] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ca = attrs(cm[1]);
        const body = cm[2] ?? "";
        const v = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/)?.[1];
        let val = null;
        if (ca.t === "inlineStr") val = textOf(body);
        else if (v !== undefined) {
          const s = decode(v);
          val = ca.t === "s" ? shared[Number(s)] : ca.t === "str" || ca.t === "e" ? s : ca.t === "b" ? s === "1" : Number(s);
        }
        if (val === "" ) val = null;
        if (val !== null) row[colIndex(ca.r)] = val;
      }
      rows[r] = Array.from(row, (x) => x ?? null); // densify holes
    }
    sheets.push({ name: a.name, rows: Array.from(rows, (r) => r ?? []) });
  }
  return { sheets };
}
