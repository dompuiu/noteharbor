import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type NotesTableProperties from "./notes-table.types";
import type UiTypes from "../types/ui";
import notesTableUiHookPartsModule from "./notes-table-ui-hook-parts";
import type useNotesTableData from "./notes-table-data-hook";

interface NotesTableUiStateResult {
  readonly allVisibleSelected: boolean;
  readonly canMoveNotes: boolean;
  readonly cancelCollectionRename: () => void;
  readonly clearSelection: () => void;
  readonly collectionActionError: string;
  readonly collectionNameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly collectionRenameDraft: string;
  readonly collectionRenameErrorId: string;
  readonly collectionRenameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly collectionTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly confirmDialog: LockedReactNode;
  readonly confirmOpen: boolean;
  readonly confirmOpenRef: LockedReferenceObject<boolean>;
  readonly deferredConditions: readonly DomainTypes.FilterCondition[];
  readonly deferredOrderedNotes: readonly DomainTypes.Note[];
  readonly focusTableAnchor: () => void;
  readonly handleCollectionRenameKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly handleDeleteCollectionAction: () => Promise<void>;
  readonly handleNewCollectionNameKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly handleNewCollectionSubmit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => void;
  readonly lastVisibleDataColumnKey: string | undefined;
  readonly noCollections: boolean;
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly renamingCollection: boolean;
  readonly reorderHint: string | undefined;
  readonly reorderRail: boolean;
  readonly requestConfirmation: (
    options: UiTypes.ConfirmationOptions,
  ) => Promise<boolean>;
  readonly resetTableState: () => void;
  readonly rowsPending: boolean;
  readonly savingCollectionRename: boolean;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly selectAllRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly selectedIdSet: Readonly<Set<number>>;
  readonly selectedIds: readonly number[];
  readonly selectedIdsRef: LockedReferenceObject<readonly number[]>;
  readonly selectedNotes: readonly DomainTypes.Note[];
  readonly selectionTabArmedRef: LockedReferenceObject<boolean>;
  readonly setCollectionActionError: Dispatch<SetStateAction<string>>;
  readonly setCollectionRenameDraft: Dispatch<SetStateAction<string>>;
  readonly setRemovedNoteIds: Dispatch<SetStateAction<readonly number[]>>;
  readonly setSelectedIds: Dispatch<SetStateAction<readonly number[]>>;
  readonly setShowShortcutsHelp: Dispatch<SetStateAction<boolean>>;
  readonly showShortcutsHelp: boolean;
  readonly showingNewCollectionForm: boolean;
  readonly someVisibleSelected: boolean;
  readonly startCollectionRename: () => void;
  readonly submitCollectionRename: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => Promise<void>;
  readonly toggleAllVisible: () => void;
  readonly toggleNote: (noteId: number) => void;
  readonly visibleColumns: readonly DomainTypes.TableColumn[];
}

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

interface UiStateSources {
  readonly collectionResult: ReturnType<typeof useCollectionUiState>;
  readonly flags: ReturnType<typeof useUiFlags>;
  readonly selectionResult: ReturnType<typeof useSelectionState>;
  readonly viewResult: ReturnType<typeof useNoteViewState>;
}

const {
    useCollectionUiState,
    useNoteViewState,
    useSelectionState,
    useUiFlags,
  } = notesTableUiHookPartsModule,
  useUiStateSources = function useUiStateSources(
    properties: NotesTableUiProperties,
    data: Readonly<ReturnType<typeof useNotesTableData>>,
  ): UiStateSources {
    const flags = useUiFlags(),
      collectionResult = useCollectionUiState(
        properties,
        flags.requestConfirmation,
      ),
      viewResult = useNoteViewState(data),
      selectionResult = useSelectionState(data, viewResult.orderedNotes);
    return { collectionResult, flags, selectionResult, viewResult };
  },
  createFocusTableAnchorHandler = function createFocusTableAnchorHandler(
    data: Readonly<ReturnType<typeof useNotesTableData>>,
  ): () => void {
    return function focusTableAnchor(): void {
      // With no rows left there is no row to land on. Keeping focus on the
      // Anchor rather than letting it fall to <body> preserves the table's
      // Escape and Tab behaviour.
      data.tableFocusAnchorRef.current?.focus({ preventScroll: true });
    };
  },
  createResetTableStateHandler = function createResetTableStateHandler(
    data: Readonly<ReturnType<typeof useNotesTableData>>,
    setSelectedIds: NotesTableUiStateResult["setSelectedIds"],
  ): () => void {
    return function resetTableState(): void {
      // Reset view only undoes view state; the column choice is structure and
      // Stays put.
      data.clearFiltersAndResetDraft();
      data.resetSort();
      setSelectedIds([]);
    };
  },
  isMultiCollection = function isMultiCollection(
    collections: NotesTableProperties["collections"],
  ): boolean {
    return Array.isArray(collections) && collections.length > 1;
  },
  useNotesTableUiState = function useNotesTableUiState(
    properties: NotesTableUiProperties,
    data: Readonly<ReturnType<typeof useNotesTableData>>,
  ): NotesTableUiStateResult {
    const sources = useUiStateSources(properties, data),
      canMoveNotes = isMultiCollection(properties.collections);
    return {
      ...sources.collectionResult,
      ...sources.flags,
      ...sources.selectionResult,
      ...sources.viewResult,
      canMoveNotes,
      focusTableAnchor: createFocusTableAnchorHandler(data),
      resetTableState: createResetTableStateHandler(
        data,
        sources.selectionResult.setSelectedIds,
      ),
    };
  };

export default useNotesTableUiState;
