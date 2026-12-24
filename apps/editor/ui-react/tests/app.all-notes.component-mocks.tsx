import type { JSX } from "react";

interface NoteEditFormProperties {
  readonly cancelLabel?: string;
  readonly noteId?: number;
  readonly onCancel?: () => void;
  readonly onDirtyChange?: (isDirty: boolean) => void;
  readonly onImagePreviewChange?: (isOpen: boolean) => void;
  readonly onSaveSuccess?: (result: {
    readonly intent?: "return" | "stay";
    readonly note: { readonly id: number };
  }) => void;
  readonly selectedCollectionId?: number;
  readonly shortcutsDisabled?: boolean;
}

const DirtyMarkButton = function DirtyMarkButton(
    properties: NoteEditFormProperties,
  ): JSX.Element {
    return (
      <button onClick={() => properties.onDirtyChange?.(true)} type="button">
        Mark dirty
      </button>
    );
  },
  PreviewToggleButtons = function PreviewToggleButtons(
    properties: NoteEditFormProperties,
  ): JSX.Element {
    return (
      <>
        <button
          onClick={() => properties.onImagePreviewChange?.(true)}
          type="button"
        >
          Preview open
        </button>
        <button
          onClick={() => properties.onImagePreviewChange?.(false)}
          type="button"
        >
          Preview close
        </button>
      </>
    );
  },
  CancelRenameButton = function CancelRenameButton(
    properties: NoteEditFormProperties,
  ): JSX.Element {
    return (
      <button onClick={() => properties.onCancel?.()} type="button">
        {properties.cancelLabel ?? "Cancel"}
      </button>
    );
  },
  SaveReturnButton = function SaveReturnButton(
    properties: NoteEditFormProperties,
  ): JSX.Element {
    return (
      <button
        onClick={() => {
          const returnValue = properties.onSaveSuccess?.({
            intent: "return",
            note: { id: properties.noteId ?? 1 },
          });
          return returnValue;
        }}
        type="button"
      >
        Save and return
      </button>
    );
  },
  SaveStayButton = function SaveStayButton(
    properties: NoteEditFormProperties,
  ): JSX.Element {
    return (
      <button
        onClick={() => {
          const returnValue = properties.onSaveSuccess?.({
            intent: "stay",
            note: { id: properties.noteId ?? 1 },
          });
          return returnValue;
        }}
        type="button"
      >
        Save and stay
      </button>
    );
  },
  MockChoices = function MockChoices(): JSX.Element {
    return (
      <div role="listbox" aria-label="Mock choices">
        <button type="button">Pick option</button>
      </div>
    );
  },
  MockTitleField = function MockTitleField(): JSX.Element {
    return (
      <label>
        Mock title
        <input type="text" />
      </label>
    );
  },
  noteEditForm = function noteEditForm(
    properties: NoteEditFormProperties,
  ): JSX.Element {
    return (
      <div
        data-collection-id={properties.selectedCollectionId ?? undefined}
        data-note-id={properties.noteId ?? undefined}
        data-shortcuts-disabled={String(properties.shortcutsDisabled ?? false)}
      >
        Note editor screen
        <DirtyMarkButton {...properties} />
        <PreviewToggleButtons {...properties} />
        <CancelRenameButton {...properties} />
        <SaveReturnButton {...properties} />
        <SaveStayButton {...properties} />
        <MockChoices />
        <MockTitleField />
      </div>
    );
  },
  componentMocks = {
    noteEditForm: { default: noteEditForm },
  };

export default componentMocks;
