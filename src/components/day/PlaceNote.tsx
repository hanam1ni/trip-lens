import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Pencil, StickyNote, Trash2 } from "lucide-react";
import { usePlaceNote, usePlaceNotes } from "../../lib/placeNotesContext";
import { TAP } from "../../lib/style";

const pill = "group -mb-2 inline-flex min-h-11 items-center rounded-full";
const pillInner = "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold motion-safe:transition-transform group-active:scale-95";

/** Personal note for a place, keyed by place name. `actions` stay on the same wrap row as Add note. */
export function PlaceNote({ placeName, actions }: { placeName: string; actions?: ReactNode }) {
  const note = usePlaceNote(placeName);
  const { saveNote, clearNote } = usePlaceNotes();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note);
  const areaId = useId();
  const areaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!editing) setDraft(note);
  }, [note, editing]);

  useEffect(() => {
    if (editing) areaRef.current?.focus();
  }, [editing]);

  const startEdit = () => {
    setDraft(note);
    setEditing(true);
  };

  const save = () => {
    saveNote(placeName, draft);
    setEditing(false);
  };

  const cancel = () => {
    setDraft(note);
    setEditing(false);
  };

  const clear = () => {
    clearNote(placeName);
    setDraft("");
    setEditing(false);
  };

  return (
    <div className="space-y-2">
      {editing ? (
        <div className="space-y-2 rounded-2xl bg-paper p-3 ring-1 ring-line">
          <label htmlFor={areaId} className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <StickyNote aria-hidden className="size-3.5 shrink-0 text-primary" strokeWidth={2.25} />
            Your note
          </label>
          <textarea
            ref={areaRef}
            id={areaId}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            placeholder="Add a personal note for this place"
            className="min-h-[5.5rem] w-full max-w-full resize-y rounded-xl bg-surface px-3 py-2 text-base leading-snug text-ink ring-1 ring-line outline-none placeholder:text-muted/70 focus-visible:ring-2 focus-visible:ring-primary"
          />
          <div className="flex flex-wrap items-center gap-x-2">
            <button type="button" onClick={save} className={pill}>
              <span className={`${pillInner} bg-primary text-white`}>Save</span>
            </button>
            <button type="button" onClick={cancel} className={pill}>
              <span className={`${pillInner} bg-neutral-soft text-ink`}>Cancel</span>
            </button>
            {(note || draft.trim()) && (
              <button type="button" onClick={clear} className={pill} aria-label={`Clear note for ${placeName}`}>
                <span className={`${pillInner} bg-neutral-soft text-ink`}>
                  <Trash2 aria-hidden className="size-3.5" strokeWidth={2.25} />
                  Clear
                </span>
              </button>
            )}
          </div>
        </div>
      ) : note ? (
        <div className="space-y-2 rounded-2xl bg-paper p-3 ring-1 ring-line">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <StickyNote aria-hidden className="size-3.5 shrink-0 text-primary" strokeWidth={2.25} />
            Your note
          </div>
          <p className="whitespace-pre-wrap break-words text-sm leading-snug text-ink">{note}</p>
          <div className="flex flex-wrap items-center gap-x-2">
            <button type="button" onClick={startEdit} className={`${pill} ${TAP}`} aria-label={`Edit note for ${placeName}`}>
              <span className={`${pillInner} bg-primary-soft text-primary`}>
                <Pencil aria-hidden className="size-3.5" strokeWidth={2.25} />
                Edit
              </span>
            </button>
            <button type="button" onClick={clear} className={`${pill} ${TAP}`} aria-label={`Clear note for ${placeName}`}>
              <span className={`${pillInner} bg-neutral-soft text-ink`}>
                <Trash2 aria-hidden className="size-3.5" strokeWidth={2.25} />
                Clear
              </span>
            </button>
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-2">
        {actions}
        {!editing && !note && (
          <button type="button" onClick={startEdit} className={`${pill} ${TAP}`} aria-label={`Add note for ${placeName}`}>
            <span className={`${pillInner} bg-primary-soft text-primary`}>
              <StickyNote aria-hidden className="size-3.5" strokeWidth={2.25} />
              Add note
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

/** Read-only note snippet for map popups. Renders nothing when the place has no note. */
export function PlaceNotePreview({ placeName }: { placeName: string }) {
  const note = usePlaceNote(placeName);
  if (!note) return null;
  return (
    <p className="mt-1.5 max-w-[16rem] whitespace-pre-wrap break-words text-xs leading-snug text-muted">
      <span className="font-semibold text-ink">Your note: </span>
      {note}
    </p>
  );
}
