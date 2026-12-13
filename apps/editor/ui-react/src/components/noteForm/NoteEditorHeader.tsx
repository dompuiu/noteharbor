import { Link } from "react-router-dom";
import { NoteCounter } from "../NoteCounter";
import { CATALOG_ROUTES } from "../../lib/routes";
import { isCollectionId } from "../../lib/noteForm";
import type { Collection } from "../../types/domain";
import type { SaveIntent } from "../../lib/noteForm";

interface NoteEditorHeaderProps {
  canNavigateNext: boolean;
  canNavigatePrevious: boolean;
  cancelLabel: string;
  captionCollection: Collection | null;
  currentNotePosition: number | null;
  hasTargetCollection: boolean;
  isCreateMode: boolean;
  onAddBefore?: () => void;
  onCancel?: () => void;
  onCopyDetails: () => void;
  onJumpToPosition?: (position: number) => void;
  onNavigateNext?: () => void;
  onNavigatePrevious?: () => void;
  onPasteDetails: () => void;
  onSaveIntent: (intent: SaveIntent) => void;
  positionInvalid: boolean;
  saving: boolean;
  screenTitle: string;
  selectedCollectionId: number | null;
  showCounter: boolean;
  totalNotesInView: number;
}

export function NoteEditorHeader({
  canNavigateNext,
  canNavigatePrevious,
  cancelLabel,
  captionCollection,
  currentNotePosition,
  hasTargetCollection,
  isCreateMode,
  onAddBefore,
  onCancel,
  onCopyDetails,
  onJumpToPosition,
  onNavigateNext,
  onNavigatePrevious,
  onPasteDetails,
  onSaveIntent,
  positionInvalid,
  saving,
  screenTitle,
  selectedCollectionId,
  showCounter,
  totalNotesInView,
}: NoteEditorHeaderProps) {
  const closeDisabled = saving || positionInvalid || !hasTargetCollection;

  return (
    <div className="panel-heading note-editor-heading">
      <div className="panel-heading-copy">
        <div className="note-editor-title">
          {captionCollection ? (
            <p className="eyebrow collection-eyebrow">
              {captionCollection.name}
            </p>
          ) : null}
          <h1>{screenTitle}</h1>
        </div>
        {/* Position context, with the one command that acts on it; the
            save path keeps the action side to itself. The Showcase overlay
            has no table sequence, so it hides the counter. */}
        {showCounter || (!isCreateMode && onAddBefore) ? (
          <div className="note-editor-position">
            {showCounter ? (
              <NoteCounter
                addMode={isCreateMode}
                canGoNext={canNavigateNext}
                canGoPrevious={canNavigatePrevious}
                counterTitle={
                  isCreateMode
                    ? "A new note will be inserted here"
                    : "Current note in table view"
                }
                jumpLabel="Current note position"
                onJump={(position) => {
                  if (position != null) {
                    onJumpToPosition?.(position);
                  }
                }}
                onNext={onNavigateNext}
                onPrevious={onNavigatePrevious}
                position={currentNotePosition}
                total={totalNotesInView}
              />
            ) : null}
            {!isCreateMode && onAddBefore ? (
              <button
                className="button"
                data-shortcut="Ctrl+A"
                disabled={saving}
                onClick={onAddBefore}
                type="button"
              >
                Add before
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="inline-actions">
        <button
          aria-label="Paste note details"
          className="icon-link"
          onClick={onPasteDetails}
          title="Paste note details"
          type="button"
        >
          <svg
            aria-hidden="true"
            height="16"
            viewBox="0 0 24 24"
            width="16"
          >
            <path
              d="M9 5h6"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="2"
            />
            <path
              d="M9 3h6a2 2 0 012 2v1H7V5a2 2 0 012-2z"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path
              d="M8 6H6a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V8a2 2 0 00-2-2h-2"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path
              d="M12 10v6"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="2"
            />
            <path
              d="M9.5 13.5L12 16l2.5-2.5"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
            />
          </svg>
        </button>
        <button
          aria-label="Copy note details"
          className="icon-link"
          onClick={onCopyDetails}
          title="Copy note details"
          type="button"
        >
          <svg
            aria-hidden="true"
            height="16"
            viewBox="0 0 24 24"
            width="16"
          >
            <rect
              fill="none"
              height="10"
              rx="2"
              stroke="currentColor"
              strokeWidth="2"
              width="10"
              x="9"
              y="9"
            />
            <rect
              fill="none"
              height="10"
              rx="2"
              stroke="currentColor"
              strokeWidth="2"
              width="10"
              x="5"
              y="5"
            />
          </svg>
        </button>
        {onCancel ? (
          <button
            className="button"
            data-shortcut="Esc"
            onClick={onCancel}
            type="button"
          >
            {cancelLabel}
          </button>
        ) : (
          <Link
            className="button"
            title={cancelLabel}
            to={
              isCollectionId(selectedCollectionId)
                ? CATALOG_ROUTES.collection(selectedCollectionId)
                : CATALOG_ROUTES.collections
            }
          >
            {cancelLabel}
          </Link>
        )}
        <button
          className="button"
          data-shortcut="Ctrl+Shift+S"
          form="edit-note-form"
          onClick={() => onSaveIntent("return")}
          disabled={closeDisabled}
          type="submit"
        >
          {isCreateMode ? "Add & close" : "Save & close"}
        </button>
        <button
          className="button button-primary"
          data-shortcut="Ctrl+S"
          form="edit-note-form"
          onClick={() => onSaveIntent("stay")}
          disabled={closeDisabled}
          type="submit"
        >
          {saving
            ? isCreateMode
              ? "Adding..."
              : "Saving..."
            : isCreateMode
              ? "Add"
              : "Save"}
        </button>
      </div>
    </div>
  );
}
