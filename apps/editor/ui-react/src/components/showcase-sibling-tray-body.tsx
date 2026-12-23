import showcaseTrayNoteCardModule, {
  type NoteImage,
} from "./showcase-tray-note-card";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";

interface ShowcaseSiblingTrayBodyProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly error: string;
  readonly inShowcase: Readonly<Set<number>>;
  readonly loading: boolean;
  readonly note: DomainTypes.Note;
  readonly selectedId: number | undefined;
  readonly siblings: readonly DomainTypes.Note[];
  readonly onOpenCurrentImage: () => void;
  readonly onOpenSiblingPhoto: (
    sibling: DomainTypes.Note,
    trigger: LockedHTMLElement | undefined,
    image: NoteImage | undefined,
  ) => void;
  readonly onRetry: () => void;
  readonly onSelect: (
    note: DomainTypes.Note,
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ) => void;
}

// The pinned current Note and the filmstrip of its siblings, with the tray's
// Three quiet states.
const { TrayNoteCard } = showcaseTrayNoteCardModule,
  ShowcaseTrayError = function ShowcaseTrayError({
    error,
    onRetry,
  }: {
    readonly error: string;
    readonly onRetry: () => void;
  }): JSX.Element {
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
  }: ShowcaseSiblingTrayBodyProperties): JSX.Element {
    return (
      <div className="showcase-tray-body">
        <TrayNoteCard
          collections={collections}
          current
          note={note}
          onOpenPhoto={onOpenCurrentImage}
        />

        <div className="showcase-tray-list">
          {loading && <p className="showcase-tray-state">Loading siblings…</p>}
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
                  onOpenPhoto={(trigger, image) => {
                    onOpenSiblingPhoto(sibling, trigger, image);
                  }}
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
