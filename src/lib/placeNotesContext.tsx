import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  clearPlaceNote, getPlaceNote, getPlaceNotes, setPlaceNote, subscribePlaceNotes, type PlaceNotesMap,
} from "./placeNotes";

interface PlaceNotesCtx {
  notes: PlaceNotesMap;
  getNote: (placeName: string) => string;
  saveNote: (placeName: string, text: string) => void;
  clearNote: (placeName: string) => void;
}

const Ctx = createContext<PlaceNotesCtx | null>(null);

export function PlaceNotesProvider({ children }: { children: ReactNode }) {
  const [notes, setNotes] = useState<PlaceNotesMap>(getPlaceNotes);

  useEffect(() => subscribePlaceNotes(() => setNotes({ ...getPlaceNotes() })), []);

  const value = useMemo<PlaceNotesCtx>(() => ({
    notes,
    getNote: getPlaceNote,
    saveNote: setPlaceNote,
    clearNote: clearPlaceNote,
  }), [notes]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePlaceNotes(): PlaceNotesCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("usePlaceNotes must be used inside <PlaceNotesProvider>");
  return c;
}

export function usePlaceNote(placeName: string): string {
  const { notes, getNote } = usePlaceNotes();
  return notes[placeName.trim()] ?? getNote(placeName);
}
