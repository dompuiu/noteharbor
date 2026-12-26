"use no memo";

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
  HeaderTitleBlock = function HeaderTitleBlock(
    properties: NoteEditorHeaderProperties,
  ): JSX.Element {
    const showPosition =
      properties.showCounter ||
      (!properties.isCreateMode && Boolean(properties.onAddBefore));
    return (
      <div className="panel-heading-copy">
        <EditorTitle
          captionCollection={properties.captionCollection}
          screenTitle={properties.screenTitle}
        />
        {showPosition && <PositionContext {...properties} />}
      </div>
    );
  },
  isSaveButtonDisabled = function isSaveButtonDisabled(
    properties: NoteEditorHeaderProperties,
  ): boolean {
    return (
      properties.saving ||
      properties.positionInvalid ||
      !properties.hasTargetCollection
    );
  },
  CloseSaveButton = function CloseSaveButton(
    properties: NoteEditorHeaderProperties,
  ): JSX.Element {
    return (
      <button
        className="button"
        data-shortcut="Ctrl+Shift+S"
        disabled={isSaveButtonDisabled(properties)}
        form="edit-note-form"
        onClick={(): void => {
          properties.onSaveIntent("return");
        }}
        type="submit"
      >
        {resolveCancelLabel(properties.isCreateMode)}
      </button>
    );
  },
  StaySaveButton = function StaySaveButton(
    properties: NoteEditorHeaderProperties,
  ): JSX.Element {
    return (
      <button
        className="button button-primary"
        data-shortcut="Ctrl+S"
        disabled={isSaveButtonDisabled(properties)}
        form="edit-note-form"
        onClick={(): void => {
          properties.onSaveIntent("stay");
        }}
        type="submit"
      >
        {resolveSaveLabel(properties.saving, properties.isCreateMode)}
      </button>
    );
  },
  NoteEditorHeaderActions = function NoteEditorHeaderActions(
    properties: NoteEditorHeaderProperties,
  ): JSX.Element {
    return (
      <div className="inline-actions">
        <PasteDetailsButton onPasteDetails={properties.onPasteDetails} />
        <CopyDetailsButton onCopyDetails={properties.onCopyDetails} />
        <CancelAction
          cancelHref={properties.cancelHref}
          cancelLabel={properties.cancelLabel}
          onCancel={properties.onCancel}
        />
        <CloseSaveButton {...properties} />
        <StaySaveButton {...properties} />
      </div>
    );
  },
  NoteEditorHeader = function NoteEditorHeader(
    properties: NoteEditorHeaderProperties,
  ): JSX.Element {
    return (
      <div className="panel-heading note-editor-heading">
        <HeaderTitleBlock {...properties} />
        <NoteEditorHeaderActions {...properties} />
      </div>
    );
  };

export default NoteEditorHeader;
