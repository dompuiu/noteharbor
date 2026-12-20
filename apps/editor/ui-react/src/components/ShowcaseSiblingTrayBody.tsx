import type { MouseEvent as ReactMouseEvent } from "react";
import { TrayNoteCard } from "./ShowcaseTrayNoteCard";
import type { NoteImage } from "./ShowcaseTrayNoteCard";
import type { Collection, Note } from "../types/domain";

interface ShowcaseSiblingTrayBodyProps {
  collections: Collection[];
  error: string;
  inShowcase: Set<number>;
  loading: boolean;
  note: Note;
  selectedId: number | null;
  siblings: Note[];
  onOpenCurrentImage: () => void;
  onOpenSiblingPhoto: (
    sibling: Note,
    trigger: HTMLElement | null,
    image: NoteImage | null,
  ) => void;
  onRetry: () => void;
  onSelect: (note: Note, event: ReactMouseEvent<HTMLButtonElement>) => void;
}

// The pinned current Note and the filmstrip of its siblings, with the tray's
// Three quiet states.
export const ShowcaseSiblingTrayBody = function ShowcaseSiblingTrayBody({
  collections,
  error,
  inShowcase,
  loading,
  note,
  selectedId,
  siblings,
  onOpenCurrentImage,
  onOpenSiblingPhoto,
  onRetry,
  onSelect,
}: ShowcaseSiblingTrayBodyProps) {
  return (
    <div className="showcase-tray-body">
      <TrayNoteCard
        collections={collections}
        current
        note={note}
        onOpenPhoto={onOpenCurrentImage}
      />

      <div className="showcase-tray-list">
        {loading ? (
          <p className="showcase-tray-state">Loading siblings…</p>
        ) : null}
        {!loading && error ? (
          <div className="showcase-tray-error" role="alert">
            <p>{error}</p>
            <button className="button" onClick={onRetry} type="button">
              Try again
            </button>
          </div>
        ) : null}
        {!loading && !error && siblings.length === 0 ? (
          <p className="showcase-tray-state">No siblings found.</p>
        ) : null}
        {!loading && !error
          ? siblings.map((sibling) => {
              const isHere = inShowcase.has(sibling.id);

              return (
                <TrayNoteCard
                  collections={collections}
                  inShowcase={isHere}
                  key={sibling.id}
                  note={sibling}
                  onOpenPhoto={(trigger, image) =>
                    onOpenSiblingPhoto(sibling, trigger, image)
                  }
                  onSelect={onSelect}
                  selected={sibling.id === selectedId}
                />
              );
            })
          : null}
      </div>
    </div>
  );
};
