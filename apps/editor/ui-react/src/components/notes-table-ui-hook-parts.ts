import {
  type Dispatch,
  type SetStateAction,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type NotesTableProperties from "./notes-table.types";
import confirmDialogModule from "./confirm-dialog";
import isEmptyLibrary from "../lib/library-state";
import useCollectionRename from "../lib/use-collection-rename";
import useNoteView from "../lib/use-note-view";
import type useNotesTableData from "./notes-table-data-hook";
import useTableSelection from "../lib/use-table-selection";

type NotesTableUiProperties = Readonly<
  Pick<
    NotesTableProperties,
    | "collection"
    | "collectionId"
    | "collections"
    | "collectionsError"
    | "isNewCollection"
    | "loadingCollections"
    | "onCancelNewCollection"
    | "onDeleteCollection"
    | "onRenameCollection"
    | "onSaveNewCollection"
  >
>;

interface UiFlags {
  readonly confirmDialog: LockedReactNode;
  readonly confirmOpen: boolean;
  readonly confirmOpenRef: LockedReferenceObject<boolean>;
  readonly requestConfirmation: ReturnType<
    typeof confirmDialogModule.useConfirmation
  >["confirm"];
  readonly selectAllRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly setShowShortcutsHelp: Dispatch<SetStateAction<boolean>>;
  readonly showShortcutsHelp: boolean;
}

type CollectionUiState = ReturnType<typeof useCollectionRename> & {
  readonly noCollections: boolean;
};

type ConfirmationUiProperties = Pick<
  UiFlags,
  "confirmDialog" | "confirmOpen" | "confirmOpenRef" | "requestConfirmation"
>;

type NoteViewState = ReturnType<typeof useNoteView> & {
  readonly setRemovedNoteIds: Dispatch<SetStateAction<readonly number[]>>;
};

type TableSelectionState = ReturnType<typeof useTableSelection>;

const { useConfirmation } = confirmDialogModule,
  useConfirmationUiState =
    function useConfirmationUiState(): ConfirmationUiProperties {
      const confirmOpenReference = useRef<boolean>(false),
        {
          confirm: requestConfirmation,
          dialog: confirmDialog,
          isOpen: confirmOpen,
        } = useConfirmation();
      useLayoutEffect(() => {
        confirmOpenReference.current = confirmOpen;
      }, [confirmOpen]);
      return {
        confirmDialog,
        confirmOpen,
        confirmOpenRef: confirmOpenReference,
        requestConfirmation,
      };
    },
  useUiFlags = function useUiFlags(): UiFlags {
    const [showShortcutsHelp, setShowShortcutsHelp] = useState(false),
      selectAllReference = useRef<HTMLInputElement | null>(null),
      confirmation = useConfirmationUiState();
    return {
      ...confirmation,
      selectAllRef: selectAllReference,
      setShowShortcutsHelp,
      showShortcutsHelp,
    };
  },
  createRenameConfirmHandler = function createRenameConfirmHandler(
    requestConfirmation: UiFlags["requestConfirmation"],
  ): Parameters<typeof useCollectionRename>[0]["confirm"] {
    return async function shouldConfirmRename(options): Promise<boolean> {
      return requestConfirmation(options);
    };
  },
  buildCollectionRenameOptions = function buildCollectionRenameOptions(
    properties: NotesTableUiProperties,
    requestConfirmation: UiFlags["requestConfirmation"],
  ): Parameters<typeof useCollectionRename>[0] {
    return {
      collection: properties.collection,
      collectionId: properties.collectionId,
      confirm: createRenameConfirmHandler(requestConfirmation),
      isNewCollection: properties.isNewCollection ?? false,
      onCancelNewCollection: properties.onCancelNewCollection,
      onDeleteCollection: properties.onDeleteCollection,
      onRenameCollection: properties.onRenameCollection,
      onSaveNewCollection: properties.onSaveNewCollection,
    };
  },
  useCollectionUiState = function useCollectionUiState(
    properties: NotesTableUiProperties,
    requestConfirmation: UiFlags["requestConfirmation"],
  ): CollectionUiState {
    const renameState = useCollectionRename(
        buildCollectionRenameOptions(properties, requestConfirmation),
      ),
      // An empty library is not an outage; a failed load keeps its inline
      // `collectionsError` instead.
      noCollections = isEmptyLibrary({
        collections: properties.collections,
        collectionsError: properties.collectionsError,
        loadingCollections: properties.loadingCollections,
      });
    return { ...renameState, noCollections };
  },
  buildNoteViewOptions = function buildNoteViewOptions(
    data: Readonly<ReturnType<typeof useNotesTableData>>,
    removedNoteIds: readonly number[],
  ): Parameters<typeof useNoteView>[0] {
    return {
      conditions: data.conditions,
      notes: data.notes,
      removedNoteIds,
      sortDirection: data.sortDirection,
      sortKey: data.sortKey,
      visibleColumnKeys: data.visibleColumnKeys,
    };
  },
  useNoteViewState = function useNoteViewState(
    data: Readonly<ReturnType<typeof useNotesTableData>>,
  ): NoteViewState {
    const [removedNoteIds, setRemovedNoteIds] = useState<readonly number[]>([]);
    return {
      ...useNoteView(buildNoteViewOptions(data, removedNoteIds)),
      setRemovedNoteIds,
    };
  },
  useSelectionState = function useSelectionState(
    data: Readonly<ReturnType<typeof useNotesTableData>>,
    orderedNotes: readonly DomainTypes.Note[],
  ): TableSelectionState {
    return useTableSelection({
      notes: data.notes,
      orderedNotes,
    });
  },
  notesTableUiHookPartsModule = {
    useCollectionUiState,
    useNoteViewState,
    useSelectionState,
    useUiFlags,
  };

export default notesTableUiHookPartsModule;
