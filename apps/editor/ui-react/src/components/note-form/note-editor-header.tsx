import type DomainTypes from "../../types/domain";
import type { JSX } from "react";
import { Link } from "react-router-dom";
import NoteCounter from "../note-counter";
import type { SaveIntent } from "../../lib/note-form";

interface NoteEditorHeaderProperties {
  readonly canNavigateNext: boolean;
  readonly canNavigatePrevious: boolean;
  readonly cancelHref: string;
  readonly cancelLabel: string;
  readonly captionCollection: DomainTypes.Collection | undefined;
  readonly currentNotePosition: number | undefined;
  readonly hasTargetCollection: boolean;
  readonly isCreateMode: boolean;
  readonly onAddBefore?: () => void;
  readonly onCancel?: () => void;
  readonly onCopyDetails: () => void;
  readonly onJumpToPosition?: (position: number) => void;
  readonly onNavigateNext?: () => void;
  readonly onNavigatePrevious?: () => void;
  readonly onPasteDetails: () => void;
  readonly onSaveIntent: (intent: SaveIntent) => void;
  readonly positionInvalid: boolean;
  readonly saving: boolean;
  readonly screenTitle: string;
  readonly showCounter: boolean;
  readonly totalNotesInView: number;
}

interface PositionContextProperties {
  readonly canNavigateNext: boolean;
  readonly canNavigatePrevious: boolean;
  readonly currentNotePosition: number | undefined;
  readonly isCreateMode: boolean;
  readonly onAddBefore?: () => void;
  readonly onJumpToPosition?: (position: number) => void;
  readonly onNavigateNext?: () => void;
  readonly onNavigatePrevious?: () => void;
  readonly saving: boolean;
  readonly showCounter: boolean;
  readonly totalNotesInView: number;
}

const resolveCounterTitle = function resolveCounterTitle(
    isCreateMode: boolean,
  ): string {
    if (isCreateMode) {
      return "A new note will be inserted here";
    }
    return "Current note in table view";
  },
  resolveCancelLabel = function resolveCancelLabel(
    isCreateMode: boolean,
  ): string {
    if (isCreateMode) {
      return "Add & close";
    }
    return "Save & close";
  },
  resolveSaveLabel = function resolveSaveLabel(
    isSaving: boolean,
    isCreateMode: boolean,
  ): string {
    if (isSaving) {
      if (isCreateMode) {
        return "Adding...";
      }
      return "Saving...";
    }
    if (isCreateMode) {
      return "Add";
    }
    return "Save";
  },
  CancelAction = function CancelAction({
    cancelHref,
    cancelLabel,
    onCancel,
  }: {
    readonly cancelHref: string;
    readonly cancelLabel: string;
    readonly onCancel?: () => void;
  }): JSX.Element {
    if (onCancel) {
      return (
        <button
          className="button"
          data-shortcut="Esc"
          onClick={onCancel}
          type="button"
        >
          {cancelLabel}
        </button>
      );
    }
    return (
      <Link className="button" title={cancelLabel} to={cancelHref}>
        {cancelLabel}
      </Link>
    );
  },
  PositionContext = function PositionContext({
    canNavigateNext,
    canNavigatePrevious,
    currentNotePosition,
    isCreateMode,
    onAddBefore,
    onJumpToPosition,
    onNavigateNext,
    onNavigatePrevious,
    saving,
    showCounter,
    totalNotesInView,
  }: PositionContextProperties): JSX.Element {
    return (
      <div className="note-editor-position">
        {showCounter && (
          <NoteCounter
            addMode={isCreateMode}
            canGoNext={canNavigateNext}
            canGoPrevious={canNavigatePrevious}
            counterTitle={resolveCounterTitle(isCreateMode)}
            jumpLabel="Current note position"
            onJump={(position) => {
              if (position !== undefined) {
                onJumpToPosition?.(position);
              }
            }}
            onNext={onNavigateNext}
            onPrevious={onNavigatePrevious}
            position={currentNotePosition}
            total={totalNotesInView}
          />
        )}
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
  },
  PasteDetailsIcon = function PasteDetailsIcon(): JSX.Element {
    return (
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
    );
  },
  CopyDetailsIcon = function CopyDetailsIcon(): JSX.Element {
    return (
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
    );
  },
  EditorTitle = function EditorTitle({
    captionCollection,
    screenTitle,
  }: {
    readonly captionCollection: DomainTypes.Collection | undefined;
    readonly screenTitle: string;
  }): JSX.Element {
    return (
      <div className="note-editor-title">
        {captionCollection && (
          <p className="eyebrow collection-eyebrow">{captionCollection.name}</p>
        )}
        <h1>{screenTitle}</h1>
      </div>
    );
  },
  PasteDetailsButton = function PasteDetailsButton({
    onPasteDetails,
  }: {
    readonly onPasteDetails: () => void;
  }): JSX.Element {
    return (
      <button
        aria-label="Paste note details"
        className="icon-link"
        onClick={onPasteDetails}
        title="Paste note details"
        type="button"
      >
        <PasteDetailsIcon />
      </button>
    );
  },
  CopyDetailsButton = function CopyDetailsButton({
    onCopyDetails,
  }: {
    readonly onCopyDetails: () => void;
  }): JSX.Element {
    return (
      <button
        aria-label="Copy note details"
        className="icon-link"
        onClick={onCopyDetails}
        title="Copy note details"
        type="button"
      >
        <CopyDetailsIcon />
      </button>
    );
  },
  NoteEditorHeader = function NoteEditorHeader({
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
  }: NoteEditorHeaderProperties): JSX.Element {
    const closeDisabled = saving || positionInvalid || !hasTargetCollection,
      closeLabel = resolveCancelLabel(isCreateMode),
      saveLabel = resolveSaveLabel(saving, isCreateMode),
      showPosition = showCounter || (!isCreateMode && Boolean(onAddBefore));

    return (
      <div className="panel-heading note-editor-heading">
        <div className="panel-heading-copy">
          <EditorTitle
            captionCollection={captionCollection}
            screenTitle={screenTitle}
          />
          {/* Position context, with the one command that acts on it; the
            save path keeps the action side to itself. The Showcase overlay
            has no table sequence, so it hides the counter. */}
          {showPosition && (
            <PositionContext
              canNavigateNext={canNavigateNext}
              canNavigatePrevious={canNavigatePrevious}
              currentNotePosition={currentNotePosition}
              isCreateMode={isCreateMode}
              onAddBefore={onAddBefore}
              onJumpToPosition={onJumpToPosition}
              onNavigateNext={onNavigateNext}
              onNavigatePrevious={onNavigatePrevious}
              saving={saving}
              showCounter={showCounter}
              totalNotesInView={totalNotesInView}
            />
          )}
        </div>
        <div className="inline-actions">
          <PasteDetailsButton onPasteDetails={onPasteDetails} />
          <CopyDetailsButton onCopyDetails={onCopyDetails} />
          <CancelAction
            cancelHref={cancelHref}
            cancelLabel={cancelLabel}
            onCancel={onCancel}
          />
          <button
            className="button"
            data-shortcut="Ctrl+Shift+S"
            form="edit-note-form"
            onClick={() => {
              onSaveIntent("return");
            }}
            disabled={closeDisabled}
            type="submit"
          >
            {closeLabel}
          </button>
          <button
            className="button button-primary"
            data-shortcut="Ctrl+S"
            form="edit-note-form"
            onClick={() => {
              onSaveIntent("stay");
            }}
            disabled={closeDisabled}
            type="submit"
          >
            {saveLabel}
          </button>
        </div>
      </div>
    );
  };

export default NoteEditorHeader;
