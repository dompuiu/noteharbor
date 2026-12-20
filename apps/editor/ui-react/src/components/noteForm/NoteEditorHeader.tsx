import { Link } from "react-router-dom";
import { NoteCounter } from "../NoteCounter";
import type { Collection } from "../../types/domain";
import type { SaveIntent } from "../../lib/noteForm";

interface NoteEditorHeaderProps {
  canNavigateNext: boolean;
  canNavigatePrevious: boolean;
  cancelHref: string;
  cancelLabel: string;
  captionCollection: Collection | undefined;
  currentNotePosition: number | undefined;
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
  showCounter: boolean;
  totalNotesInView: number;
}

export const NoteEditorHeader = function NoteEditorHeader({
  canNavigateNext,
  canNavigatePrevious,
  cancelHref,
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
  showCounter,
  totalNotesInView,
}: NoteEditorHeaderProps) {
  const closeDisabled = saving || positionInvalid || !hasTargetCollection;

  let content, content3, content4, content5;
  if (showCounter || (!isCreateMode && onAddBefore)) {
    let content2;
    if (showCounter) {
      let resolvedCounterTitle;
      if (isCreateMode) {
        resolvedCounterTitle = "A new note will be inserted here";
      } else {
        resolvedCounterTitle = "Current note in table view";
      }
      content2 = (
        <NoteCounter
          addMode={isCreateMode}
          canGoNext={canNavigateNext}
          canGoPrevious={canNavigatePrevious}
          counterTitle={resolvedCounterTitle}
          jumpLabel="Current note position"
          onJump={(position) => {
            if (position != undefined) {
              onJumpToPosition?.(position);
            }
          }}
          onNext={onNavigateNext}
          onPrevious={onNavigatePrevious}
          position={currentNotePosition}
          total={totalNotesInView}
        />
      );
    } else {
      content2 = undefined;
    }
    content = (
      <div className="note-editor-position">
        {content2}
        {Boolean(!isCreateMode && onAddBefore) && (
          <button
            className="button"
            data-shortcut="Ctrl+A"
            disabled={saving}
            onClick={onAddBefore}
            type="button"
          >
            Add before
          </button>
        )}
      </div>
    );
  } else {
    content = undefined;
  }

  if (onCancel) {
    content3 = (
      <button
        className="button"
        data-shortcut="Esc"
        onClick={onCancel}
        type="button"
      >
        {cancelLabel}
      </button>
    );
  } else {
    content3 = (
      <Link className="button" title={cancelLabel} to={cancelHref}>
        {cancelLabel}
      </Link>
    );
  }

  if (isCreateMode) {
    content4 = "Add & close";
  } else {
    content4 = "Save & close";
  }

  if (saving) {
    if (isCreateMode) {
      content5 = "Adding...";
    } else {
      content5 = "Saving...";
    }
  } else if (isCreateMode) {
    content5 = "Add";
  } else {
    content5 = "Save";
  }
  return (
    <div className="panel-heading note-editor-heading">
      <div className="panel-heading-copy">
        <div className="note-editor-title">
          {captionCollection && (
            <p className="eyebrow collection-eyebrow">
              {captionCollection.name}
            </p>
          )}
          <h1>{screenTitle}</h1>
        </div>
        {/* Position context, with the one command that acts on it; the
            save path keeps the action side to itself. The Showcase overlay
            has no table sequence, so it hides the counter. */}
        {content}
      </div>
      <div className="inline-actions">
        <button
          aria-label="Paste note details"
          className="icon-link"
          onClick={onPasteDetails}
          title="Paste note details"
          type="button"
        >
          <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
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
          <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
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
        {content3}
        <button
          className="button"
          data-shortcut="Ctrl+Shift+S"
          form="edit-note-form"
          onClick={() => onSaveIntent("return")}
          disabled={closeDisabled}
          type="submit"
        >
          {content4}
        </button>
        <button
          className="button button-primary"
          data-shortcut="Ctrl+S"
          form="edit-note-form"
          onClick={() => onSaveIntent("stay")}
          disabled={closeDisabled}
          type="submit"
        >
          {content5}
        </button>
      </div>
    </div>
  );
};
