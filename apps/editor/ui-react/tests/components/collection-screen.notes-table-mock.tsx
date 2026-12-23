import type { ComponentProps, JSX } from "react";
import type NotesTable from "../../src/components/notes-table";

const UPDATED_NOTE_COUNT = 4,
  EmptyTableHead = function EmptyTableHead(): JSX.Element {
    return (
      <thead>
        <tr>
          <th>ID</th>
        </tr>
      </thead>
    );
  },
  EmptyTableBody = function EmptyTableBody(): JSX.Element {
    return (
      <tbody>
        <tr>
          <td>No notes are stored yet.</td>
        </tr>
      </tbody>
    );
  },
  EmptyNotesTable = function EmptyNotesTable(): JSX.Element {
    return (
      <table>
        <EmptyTableHead />
        <EmptyTableBody />
      </table>
    );
  },
  MockNotesTable = function MockNotesTable({
    collectionId,
    isNewCollection,
    draftCollectionName,
    onNewCollectionNameChange,
    onSaveNewCollection,
    onCancelNewCollection,
    savingNewCollection,
    draftCollectionError,
    isCollectionEditing,
    collectionEditName,
    onCollectionEditNameChange,
    onCollectionEditNameBlur,
    onCollectionEditNameKeyDown,
    collectionEditFieldRef,
    collectionEditError,
    onSaveCollectionEdit,
    onCancelCollectionEdit,
    onDeleteCollectionEdit,
    savingCollectionEdit,
    deletingCollectionEdit,
    canSaveCollectionEdit,
    onRenameCollection,
    onDeleteCollection,
    onNoteCountChange,
  }: ComponentProps<typeof NotesTable>): JSX.Element {
    if (isNewCollection === true) {
      return (
        <div data-testid="notes-table" data-new-collection="true">
          <form
            onSubmit={(event: LockedReactFormEvent<LockedHTMLFormElement>) => {
              event.preventDefault();
              void onSaveNewCollection?.();
            }}
          >
            <input
              aria-label="Collection name"
              onChange={(
                event: LockedReactChangeEvent<LockedHTMLInputElement>,
              ) => onNewCollectionNameChange?.(event.target.value)}
              value={draftCollectionName ?? ""}
            />
            <button
              aria-label="Save"
              disabled={savingNewCollection}
              onClick={() => {
                void onSaveNewCollection?.();
              }}
              type="button"
            >
              Save
            </button>
            <button
              aria-label="Cancel"
              onClick={() => onCancelNewCollection?.()}
              type="button"
            >
              Cancel
            </button>
          </form>
          {Boolean(draftCollectionError) && (
            <p role="alert">{draftCollectionError}</p>
          )}
          <EmptyNotesTable />
          <button aria-label="Add note" disabled type="button">
            Add note
          </button>
        </div>
      );
    }
    if (isCollectionEditing === true) {
      let content = "Save";
      if (savingCollectionEdit === true) {
        content = "Saving…";
      }
      return (
        <div data-collection-id={collectionId ?? ""} data-testid="notes-table">
          <input
            aria-label="Collection name"
            onBlur={() => onCollectionEditNameBlur?.()}
            onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) =>
              onCollectionEditNameChange?.(event.target.value)
            }
            onKeyDown={(
              event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
            ) => onCollectionEditNameKeyDown?.(event)}
            ref={(element: LockedHTMLInputElement | null): void => {
              if (collectionEditFieldRef !== undefined) {
                Reflect.set(collectionEditFieldRef, "current", element);
              }
            }}
            value={collectionEditName ?? ""}
          />
          {Boolean(collectionEditError) && (
            <p role="alert">{collectionEditError}</p>
          )}
          <button
            disabled={deletingCollectionEdit}
            onClick={() => onDeleteCollectionEdit?.()}
            type="button"
          >
            Delete collection
          </button>
          <button
            disabled={savingCollectionEdit}
            onClick={() => onCancelCollectionEdit?.()}
            type="button"
          >
            Cancel
          </button>
          <button
            disabled={
              canSaveCollectionEdit !== true || savingCollectionEdit === true
            }
            onClick={() => {
              void onSaveCollectionEdit?.();
            }}
            type="button"
          >
            {content}
          </button>
          Banknotes table
        </div>
      );
    }
    return (
      <div data-collection-id={collectionId ?? ""} data-testid="notes-table">
        Banknotes table
        <button
          onClick={() => {
            void onRenameCollection?.("Renamed");
          }}
          type="button"
        >
          Mock rename
        </button>
        <button
          onClick={() => {
            void onDeleteCollection?.();
          }}
          type="button"
        >
          Mock delete
        </button>
        <button
          onClick={() => onNoteCountChange?.(1, UPDATED_NOTE_COUNT)}
          type="button"
        >
          Mock note count
        </button>
      </div>
    );
  };

export default MockNotesTable;
