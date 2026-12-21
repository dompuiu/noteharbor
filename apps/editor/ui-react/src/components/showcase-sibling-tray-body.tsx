import showcaseTrayNoteCardModule, {
  type NoteImage,
} from "./showcase-tray-note-card";
import type DomainTypes from "../types/domain";
import type { MouseEvent as ReactMouseEvent } from "react";

interface ShowcaseSiblingTrayBodyProperties {
  collections: DomainTypes.Collection[];
  error: string;
  inShowcase: Set<number>;
  loading: boolean;
  note: DomainTypes.Note;
  selectedId: number | undefined;
  siblings: DomainTypes.Note[];
  onOpenCurrentImage: () => void;
  onOpenSiblingPhoto: (
    sibling: DomainTypes.Note,
    trigger: HTMLElement | undefined,
    image: NoteImage | undefined,
  ) => void;
  onRetry: () => void;
  onSelect: (
    note: DomainTypes.Note,
    event: ReactMouseEvent<HTMLButtonElement>,
  ) => void;
}

// The pinned current Note and the filmstrip of its siblings, with the tray's
// Three quiet states.
const { TrayNoteCard } = showcaseTrayNoteCardModule,
  ShowcaseTrayError = function ShowcaseTrayError({
    error,
    onRetry,
  }: {
    error: string;
    onRetry: () => void;
  }) {
    return (
      <div className="showcase-tray-error" role="alert">
        <p>{error}</p>
        <button className="button" onClick={onRetry} type="button">
          Try again
        </button>
      </div>
    );
  },
  ShowcaseSiblingTrayBody = function ShowcaseSiblingTrayBody({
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
  }: ShowcaseSiblingTrayBodyProperties) {
    return (
      <div className="showcase-tray-body">
        <TrayNoteCard
          collections={collections}
          current
          note={note}
          onOpenPhoto={onOpenCurrentImage}
        />

        <div className="showcase-tray-list">
          {Boolean(loading) && (
            <p className="showcase-tray-state">Loading siblings…</p>
          )}
          {Boolean(!loading && error) && (
            <ShowcaseTrayError error={error} onRetry={onRetry} />
          )}
          {!loading && !error && siblings.length === 0 && (
            <p className="showcase-tray-state">No siblings found.</p>
          )}
          {!loading &&
            !error &&
            siblings.map((sibling) => {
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
            })}
        </div>
      </div>
    );
  };

export default ShowcaseSiblingTrayBody;
