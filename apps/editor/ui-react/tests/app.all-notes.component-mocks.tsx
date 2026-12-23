import type { JSX } from "react";

const noteEditForm = function noteEditForm(properties: {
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
  }): JSX.Element {
    const returnValue = (
      <div
        data-collection-id={properties.selectedCollectionId ?? undefined}
        data-note-id={properties.noteId ?? undefined}
        data-shortcuts-disabled={String(properties.shortcutsDisabled ?? false)}
      >
        Note editor screen
        <button onClick={() => properties.onDirtyChange?.(true)} type="button">
          Mark dirty
        </button>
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
        <button onClick={() => properties.onCancel?.()} type="button">
          {properties.cancelLabel ?? "Cancel"}
        </button>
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
        <div role="listbox" aria-label="Mock choices">
          <button type="button">Pick option</button>
        </div>
        <label>
          Mock title
          <input type="text" />
        </label>
      </div>
    );
    return returnValue;
  },
  componentMocks = {
    noteEditForm: { default: noteEditForm },
  };

export default componentMocks;
