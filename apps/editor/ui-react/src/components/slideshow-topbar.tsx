import type DomainTypes from "../types/domain";
import NoteCounter from "./note-counter";
import tableFiltersModule from "../lib/table-filters";

interface SlideshowTopbarProperties {
  collectionName: string;
  currentIndex: number;
  filterConditions: DomainTypes.FilterCondition[];
  note: DomainTypes.Note;
  noteCollectionName: string;
  notesLength: number;
  onAdd?: (noteId: number) => void;
  onClose: () => void;
  onCopy: () => void;
  onEdit?: (noteId: number) => void;
  onJump?: (position: number) => void;
  perNoteCollection: boolean;
  progressPercent: number;
  readOnly: boolean;
  walkingCopy: string;
}

interface SlideshowProgressRailProperties {
  progressPercent: number;
}

interface SlideshowHeadingProperties {
  content: string;
  filterConditions: DomainTypes.FilterCondition[];
  walkingCopy: string;
}

interface SlideshowProgressProperties {
  currentIndex: number;
  notesLength: number;
  onJump: ((position: number) => void) | undefined;
  progressPercent: number;
}

const { filterFieldLabel } = tableFiltersModule,
  SlideshowProgressRail = function SlideshowProgressRail({
    progressPercent,
  }: SlideshowProgressRailProperties) {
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
  }: SlideshowHeadingProperties) {
    return (
      <div className="slideshow-heading">
        <p className="eyebrow">{walkingCopy}</p>
        <div className="slideshow-set">
          <p className="slideshow-collection-name">{content}</p>
          {filterConditions.map((condition) => {
            const fieldLabel = filterFieldLabel(condition.field);
            let text, resolvedClassName;

            if (condition.negated) {
              text = "not ";
            } else {
              text = "";
            }
            if (condition.negated) {
              resolvedClassName = " table-filter-chip--negated";
            } else {
              resolvedClassName = "";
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
  }: SlideshowProgressProperties) {
    return (
      <div className="slideshow-progress">
        <NoteCounter
          jumpLabel="Note position"
          onJump={(position) => {
            if (position == undefined) {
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
  }: SlideshowTopbarProperties) {
    let content;
    if (perNoteCollection) {
      content = noteCollectionName;
    } else {
      content = collectionName;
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
              onClick={() => onAdd(note.id)}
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
              onClick={() => onEdit(note.id)}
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
