import { filterFieldLabel } from "../lib/tableFilters";
import { NoteCounter } from "./NoteCounter";
import type { FilterCondition, Note } from "../types/domain";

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

export const SlideshowTopbar = function SlideshowTopbar({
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
  return (
    <header className="slideshow-topbar">
      <div className="slideshow-heading">
        <p className="eyebrow">{walkingCopy}</p>
        <div className="slideshow-set">
          <p className="slideshow-collection-name">
            {perNoteCollection ? noteCollectionName : collectionName}
          </p>
          {filterConditions.map((condition) => {
            const fieldLabel = filterFieldLabel(condition.field),
              value = `${condition.negated ? "not " : ""}${condition.value}`;

            return (
              <span
                className={`table-filter-chip slideshow-filter-chip${
                  condition.negated ? " table-filter-chip--negated" : ""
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
              if (position == null) {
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
        {readOnly || !onAdd ? null : (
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
        {readOnly || !onEdit ? null : (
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
