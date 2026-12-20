import type { FilterCondition, Note } from "../types/domain";
import NoteCounter from "./NoteCounter";
import tableFiltersModule from "../lib/tableFilters";

let { filterFieldLabel } = tableFiltersModule;

interface SlideshowTopbarProps {
  collectionName: string;
  currentIndex: number;
  filterConditions: FilterCondition[];
  note: Note;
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

const SlideshowTopbar = function SlideshowTopbar({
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
}: SlideshowTopbarProps) {
  let content;
  if (perNoteCollection) {
    content = noteCollectionName;
  } else {
    content = collectionName;
  }
  return (
    <header className="slideshow-topbar">
      <div className="slideshow-heading">
        <p className="eyebrow">{walkingCopy}</p>
        <div className="slideshow-set">
          <p className="slideshow-collection-name">{content}</p>
          {filterConditions.map((condition) => {
            const fieldLabel = filterFieldLabel(condition.field);
            let value, text, resolvedClassName;

            if (condition.negated) {
              text = "not ";
            } else {
              text = "";
            }
            value = `${text}${condition.value}`;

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
                title={`Filter ${fieldLabel} ${value}`}
              >
                {fieldLabel} {value}
              </span>
            );
          })}
        </div>
      </div>
      <div className="slideshow-topbar-actions">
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
          <span aria-hidden="true" className="slideshow-progress-rail">
            <span
              className="slideshow-progress-fill"
              style={{ width: `${progressPercent}%` }}
            />
          </span>
        </div>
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
