import type DomainTypes from "../../types/domain";
import type { JSX } from "react";
import type { SaveIntent } from "../../lib/note-form";
import noteEditorHeaderPartsModule from "./note-editor-header-parts";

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
const {
    CancelAction,
    CopyDetailsButton,
    EditorTitle,
    PasteDetailsButton,
    PositionContext,
    resolveCancelLabel,
    resolveSaveLabel,
  } = noteEditorHeaderPartsModule,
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
