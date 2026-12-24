import type { ComponentProps, JSX } from "react";
import type NotesTable from "../../src/components/notes-table";

type NotesTableProperties = ComponentProps<typeof NotesTable>;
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
  NewCollectionNameField = function NewCollectionNameField(
    properties: NotesTableProperties,
  ): JSX.Element {
    return (
      <input
        aria-label="Collection name"
        onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) =>
          properties.onNewCollectionNameChange?.(event.target.value)
        }
        value={properties.draftCollectionName ?? ""}
      />
    );
  },
  SaveNewCollectionButton = function SaveNewCollectionButton(
    properties: NotesTableProperties,
  ): JSX.Element {
    return (
      <button
        aria-label="Save"
        disabled={properties.savingNewCollection}
        onClick={() => {
          void properties.onSaveNewCollection?.();
        }}
        type="button"
      >
        Save
      </button>
    );
  },
  CancelNewCollectionButton = function CancelNewCollectionButton(
    properties: NotesTableProperties,
  ): JSX.Element {
    return (
      <button
        aria-label="Cancel"
        onClick={() => properties.onCancelNewCollection?.()}
        type="button"
      >
        Cancel
      </button>
    );
  },
  NewCollectionForm = function NewCollectionForm(
    properties: NotesTableProperties,
  ): JSX.Element {
    return (
      <form
        onSubmit={(event: LockedReactFormEvent<LockedHTMLFormElement>) => {
          event.preventDefault();
          void properties.onSaveNewCollection?.();
        }}
      >
        <NewCollectionNameField {...properties} />
        <SaveNewCollectionButton {...properties} />
        <CancelNewCollectionButton {...properties} />
      </form>
    );
  },
  NewCollectionPanel = function NewCollectionPanel(
    properties: NotesTableProperties,
  ): JSX.Element {
    return (
      <div data-testid="notes-table" data-new-collection="true">
        <NewCollectionForm {...properties} />
        {Boolean(properties.draftCollectionError) && (
          <p role="alert">{properties.draftCollectionError}</p>
        )}
        <EmptyNotesTable />
        <button aria-label="Add note" disabled type="button">
          Add note
        </button>
      </div>
    );
  },
  makeEditFieldReference = function makeEditFieldReference(
    reference: NotesTableProperties["collectionEditFieldRef"],
  ): (element: LockedHTMLInputElement | null) => void {
    return (element): void => {
      if (reference !== undefined) {
        Reflect.set(reference, "current", element);
      }
    };
  },
  CollectionEditNameField = function CollectionEditNameField(
    properties: NotesTableProperties,
  ): JSX.Element {
    return (
      <input
        aria-label="Collection name"
        onBlur={() => properties.onCollectionEditNameBlur?.()}
        onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) =>
          properties.onCollectionEditNameChange?.(event.target.value)
        }
        onKeyDown={(event: LockedReactKeyboardEvent<LockedHTMLInputElement>) =>
          properties.onCollectionEditNameKeyDown?.(event)
        }
        ref={makeEditFieldReference(properties.collectionEditFieldRef)}
        value={properties.collectionEditName ?? ""}
      />
    );
  },
  DeleteCollectionButton = function DeleteCollectionButton(
    properties: NotesTableProperties,
  ): JSX.Element {
    return (
      <button
        disabled={properties.deletingCollectionEdit}
        onClick={() => properties.onDeleteCollectionEdit?.()}
        type="button"
      >
        Delete collection
      </button>
    );
  },
  CancelCollectionEditButton = function CancelCollectionEditButton(
    properties: NotesTableProperties,
  ): JSX.Element {
    return (
      <button
        disabled={properties.savingCollectionEdit}
        onClick={() => properties.onCancelCollectionEdit?.()}
        type="button"
      >
        Cancel
      </button>
    );
  },
  saveCollectionLabel = function saveCollectionLabel(
    saving: boolean | undefined,
  ): string {
    if (saving === true) {
      return "Saving…";
    }
    return "Save";
  },
  SaveCollectionButton = function SaveCollectionButton(
    properties: NotesTableProperties,
  ): JSX.Element {
    return (
      <button
        disabled={
          properties.canSaveCollectionEdit !== true ||
          properties.savingCollectionEdit === true
        }
        onClick={() => {
          void properties.onSaveCollectionEdit?.();
        }}
        type="button"
      >
        {saveCollectionLabel(properties.savingCollectionEdit)}
      </button>
    );
  },
  EditingCollectionPanel = function EditingCollectionPanel(
    properties: NotesTableProperties,
  ): JSX.Element {
    return (
      <div
        data-collection-id={properties.collectionId ?? ""}
        data-testid="notes-table"
      >
        <CollectionEditNameField {...properties} />
        {Boolean(properties.collectionEditError) && (
          <p role="alert">{properties.collectionEditError}</p>
        )}
        <DeleteCollectionButton {...properties} />
        <CancelCollectionEditButton {...properties} />
        <SaveCollectionButton {...properties} />
        Banknotes table
      </div>
    );
  },
  MockRenameButton = function MockRenameButton(
    properties: NotesTableProperties,
  ): JSX.Element {
    return (
      <button
        onClick={() => {
          void properties.onRenameCollection?.("Renamed");
        }}
        type="button"
      >
        Mock rename
      </button>
    );
  },
  MockDeleteButton = function MockDeleteButton(
    properties: NotesTableProperties,
  ): JSX.Element {
    return (
      <button
        onClick={() => {
          void properties.onDeleteCollection?.();
        }}
        type="button"
      >
        Mock delete
      </button>
    );
  },
  ViewCollectionMaintenanceActions = function ViewCollectionMaintenanceActions(
    properties: NotesTableProperties,
  ): JSX.Element {
    return (
      <>
        <MockRenameButton {...properties} />
        <MockDeleteButton {...properties} />
      </>
    );
  },
  MockNoteCountButton = function MockNoteCountButton(
    properties: NotesTableProperties,
  ): JSX.Element {
    return (
      <button
        onClick={() => properties.onNoteCountChange?.(1, UPDATED_NOTE_COUNT)}
        type="button"
      >
        Mock note count
      </button>
    );
  },
  ViewCollectionPanel = function ViewCollectionPanel(
    properties: NotesTableProperties,
  ): JSX.Element {
    return (
      <div
        data-collection-id={properties.collectionId ?? ""}
        data-testid="notes-table"
      >
        Banknotes table
        <ViewCollectionMaintenanceActions {...properties} />
        <MockNoteCountButton {...properties} />
      </div>
    );
  },
  MockNotesTable = function MockNotesTable(
    properties: NotesTableProperties,
  ): JSX.Element {
    if (properties.isNewCollection === true) {
      return <NewCollectionPanel {...properties} />;
    }
    if (properties.isCollectionEditing === true) {
      return <EditingCollectionPanel {...properties} />;
    }
    return <ViewCollectionPanel {...properties} />;
  };

export default MockNotesTable;
