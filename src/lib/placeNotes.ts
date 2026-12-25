/** localStorage key for personal place notes. Value is a JSON object of trimmed place name → note text. */
export const PLACE_NOTES_KEY = "trip-lens:place-notes:v1";

export type PlaceNotesMap = Record<string, string>;

/** Trim so the same place keeps its note after whitespace-only title differences. */
export function normalizePlaceName(name: string): string {
  return name.trim();
}

function sanitizeNote(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
}

function parseNotes(raw: string | null): PlaceNotesMap {
  if (!raw) return {};
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const out: PlaceNotesMap = {};
  for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof value !== "string") continue;
    const name = normalizePlaceName(key);
    const note = sanitizeNote(value);
    if (name && note) out[name] = note;
  }
  return out;
}

function read(): PlaceNotesMap {
  try {
    return parseNotes(localStorage.getItem(PLACE_NOTES_KEY));
  } catch {
    return {};
  }
}

let notes: PlaceNotesMap = typeof localStorage === "undefined" ? {} : read();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

function persist() {
  try {
    if (!Object.keys(notes).length) localStorage.removeItem(PLACE_NOTES_KEY);
    else localStorage.setItem(PLACE_NOTES_KEY, JSON.stringify(notes));
  } catch { /* ignore quota / private mode / blocked storage */ }
  emit();
}

function reloadFromStorage() {
  notes = read();
  emit();
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === PLACE_NOTES_KEY || event.key === null) reloadFromStorage();
  });
}

export const getPlaceNotes = (): PlaceNotesMap => notes;

export function getPlaceNote(placeName: string): string {
  return notes[normalizePlaceName(placeName)] ?? "";
}

export function subscribePlaceNotes(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** Save a note for a place. Empty or whitespace-only text removes the entry. */
export function setPlaceNote(placeName: string, text: string) {
  const name = normalizePlaceName(placeName);
  if (!name) return;
  const note = sanitizeNote(text);
  const next = { ...notes };
  if (!note) delete next[name];
  else next[name] = note;
  notes = next;
  persist();
}

export function clearPlaceNote(placeName: string) {
  setPlaceNote(placeName, "");
}
