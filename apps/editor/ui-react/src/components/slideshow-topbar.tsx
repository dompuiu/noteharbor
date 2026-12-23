import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import NoteCounter from "./note-counter";
import tableFiltersModule from "../lib/table-filters";

interface SlideshowTopbarProperties {
  readonly collectionName: string;
  readonly currentIndex: number;
  readonly filterConditions: readonly DomainTypes.FilterCondition[];
  readonly note: DomainTypes.Note;
  readonly noteCollectionName: string;
  readonly notesLength: number;
  readonly onAdd?: (noteId: number) => void;
  readonly onClose: () => void;
  readonly onCopy: () => void;
  readonly onEdit?: (noteId: number) => void;
  readonly onJump?: (position: number) => void;
  readonly perNoteCollection: boolean;
  readonly progressPercent: number;
  readonly readOnly: boolean;
  readonly walkingCopy: string;
}

interface SlideshowProgressRailProperties {
  readonly progressPercent: number;
}

interface SlideshowHeadingProperties {
  readonly content: string;
  readonly filterConditions: readonly DomainTypes.FilterCondition[];
  readonly walkingCopy: string;
}

interface SlideshowProgressProperties {
  readonly currentIndex: number;
  readonly notesLength: number;
  readonly onJump: ((position: number) => void) | undefined;
  readonly progressPercent: number;
}

const { filterFieldLabel } = tableFiltersModule,
  SlideshowProgressRail = function SlideshowProgressRail({
    progressPercent,
  }: SlideshowProgressRailProperties): JSX.Element {
    return (
      <span aria-hidden="true" className="slideshow-progress-rail">
        <span
          className="slideshow-progress-fill"
          style={{ width: `${progressPercent}%` }}
        />
      </span>
    );
  },
  SlideshowHeading = function SlideshowHeading({
    content,
    filterConditions,
    walkingCopy,
  }: SlideshowHeadingProperties): JSX.Element {
    return (
      <div className="slideshow-heading">
        <p className="eyebrow">{walkingCopy}</p>
        <div className="slideshow-set">
          <p className="slideshow-collection-name">{content}</p>
          {filterConditions.map((condition) => {
            const fieldLabel = filterFieldLabel(condition.field);
            let text = "",
              resolvedClassName = "";

            if (condition.negated) {
              text = "not ";
              resolvedClassName = " table-filter-chip--negated";
            }
            return (
              <span
                className={`table-filter-chip slideshow-filter-chip${
                  resolvedClassName
                }`}
                key={condition.id}
                title={`Filter ${fieldLabel} ${text}${condition.value}`}
              >
                {fieldLabel} {text}
                {condition.value}
              </span>
            );
          })}
        </div>
      </div>
    );
  },
  SlideshowProgress = function SlideshowProgress({
    currentIndex,
    notesLength,
    onJump,
    progressPercent,
  }: SlideshowProgressProperties): JSX.Element {
    return (
      <div className="slideshow-progress">
        <NoteCounter
          jumpLabel="Note position"
          onJump={(position) => {
            if (position === undefined) {
              return;
            }

            onJump?.(position);
          }}
          position={currentIndex + 1}
          separator=" of "
          showArrows={false}
          total={notesLength}
          variant="dark"
        />
        <SlideshowProgressRail progressPercent={progressPercent} />
      </div>
    );
  },
  SlideshowTopbar = function SlideshowTopbar({
    collectionName,
    currentIndex,
    filterConditions,
    note,
    noteCollectionName,
    notesLength,
    onAdd,
    onClose,
    onCopy,
    onEdit,
    onJump,
    perNoteCollection,
    progressPercent,
    readOnly,
    walkingCopy,
  }: SlideshowTopbarProperties): JSX.Element {
    let content = collectionName;
    if (perNoteCollection) {
      content = noteCollectionName;
    }
    return (
      <header className="slideshow-topbar">
        <SlideshowHeading
          content={content}
          filterConditions={filterConditions}
          walkingCopy={walkingCopy}
        />
        <div className="slideshow-topbar-actions">
          <SlideshowProgress
            currentIndex={currentIndex}
            notesLength={notesLength}
            onJump={onJump}
            progressPercent={progressPercent}
          />
          <button
            aria-label="Copy fields"
            className="button"
            onClick={onCopy}
            title="Copy fields"
            type="button"
          >
            Copy fields
          </button>
          {!(readOnly || !onAdd) && (
            <button
              aria-label="Add before this note"
              className="button"
              onClick={() => {
                onAdd(note.id);
              }}
              title="Add note before this one (a)"
              type="button"
            >
              Add before
            </button>
          )}
          {!(readOnly || !onEdit) && (
            <button
              aria-label="Edit note"
              className="button button-primary"
              onClick={() => {
                onEdit(note.id);
              }}
              title="Edit note (e)"
              type="button"
            >
              Edit
            </button>
          )}
          <span aria-hidden="true" className="slideshow-topbar-divider" />
          <button
            aria-label="Close slideshow"
            className="button slideshow-close"
            data-shortcut="Esc"
            onClick={onClose}
            title="Close slideshow"
            type="button"
          >
            Close
          </button>
        </div>
      </header>
    );
  };

export default SlideshowTopbar;
