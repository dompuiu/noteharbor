import {
  type Dispatch,
  type SetStateAction,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import type NotesTableProperties from "./notes-table.types";
import type UiTypes from "../types/ui";
import confirmDialogModule from "./confirm-dialog";
import isEmptyLibrary from "../lib/library-state";
import useCollectionRename from "../lib/use-collection-rename";
import useNoteView from "../lib/use-note-view";
import type useNotesTableData from "./notes-table-data-hook";
import useTableSelection from "../lib/use-table-selection";

const { useConfirmation } = confirmDialogModule,
  useNotesTableUiState = function useNotesTableUiState(
    {
      collection,
      collectionId,
      collections,
      collectionsError,
      isNewCollection = false,
      loadingCollections,
      onCancelNewCollection,
      onDeleteCollection,
      onRenameCollection,
      onSaveNewCollection,
    }: Readonly<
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
    >,
    data: Readonly<ReturnType<typeof useNotesTableData>>,
  ): {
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
  } {
    const canMoveNotes = Array.isArray(collections) && collections.length > 1,
      [showShortcutsHelp, setShowShortcutsHelp] = useState<boolean>(false),
      selectAllReference = useRef<HTMLInputElement | null>(null),
      confirmOpenReference = useRef<boolean>(false),
      {
        confirm: requestConfirmation,
        dialog: confirmDialog,
        isOpen: confirmOpen,
      } = useConfirmation();
    useLayoutEffect(() => {
      confirmOpenReference.current = confirmOpen;
    }, [confirmOpen]);

    {
      const {
          cancelCollectionRename,
          collectionActionError,
          collectionNameFieldRef,
          collectionRenameDraft,
          collectionRenameErrorId,
          collectionRenameFieldRef,
          collectionTitleButtonRef,
          handleCollectionRenameKeyDown,
          handleDeleteCollectionAction,
          handleNewCollectionNameKeyDown,
          handleNewCollectionSubmit,
          renamingCollection,
          savingCollectionRename,
          setCollectionActionError,
          setCollectionRenameDraft,
          showingNewCollectionForm,
          startCollectionRename,
          submitCollectionRename,
        } = useCollectionRename({
          collection,
          collectionId,
          confirm: async (options) => requestConfirmation(options),
          isNewCollection,
          onCancelNewCollection,
          onDeleteCollection,
          onRenameCollection,
          onSaveNewCollection,
        }),
        // An empty library is not an outage; a failed load keeps its inline
        // `collectionsError` instead.
        noCollections = isEmptyLibrary({
          collections,
          collectionsError,
          loadingCollections,
        }),
        [removedNoteIds, setRemovedNoteIds] = useState<readonly number[]>([]),
        {
          deferredConditions,
          deferredOrderedNotes,
          lastVisibleDataColumnKey,
          orderedNotes,
          reorderHint,
          reorderRail,
          rowsPending,
          searchColumns,
          visibleColumns,
        } = useNoteView({
          conditions: data.conditions,
          notes: data.notes,
          removedNoteIds,
          sortDirection: data.sortDirection,
          sortKey: data.sortKey,
          visibleColumnKeys: data.visibleColumnKeys,
        }),
        {
          allVisibleSelected,
          clearSelection,
          selectedIdSet,
          selectedIds,
          selectedIdsRef,
          selectedNotes,
          selectionTabArmedRef,
          setSelectedIds,
          someVisibleSelected,
          toggleAllVisible,
          toggleNote,
        } = useTableSelection({ notes: data.notes, orderedNotes }),
        focusTableAnchor = function focusTableAnchor(): void {
          // With no rows left there is no row to land on. Keeping focus on the
          // Anchor rather than letting it fall to <body> preserves the table's
          // Escape and Tab behaviour.
          data.tableFocusAnchorRef.current?.focus({ preventScroll: true });
        },
        // Reset view only undoes view state; the column choice is structure and
        // Stays put.
        resetTableState = function resetTableState(): void {
          data.clearFiltersAndResetDraft();
          data.resetSort();
          setSelectedIds([]);
        };

      return {
        allVisibleSelected,
        canMoveNotes,
        cancelCollectionRename,
        clearSelection,
        collectionActionError,
        collectionNameFieldRef,
        collectionRenameDraft,
        collectionRenameErrorId,
        collectionRenameFieldRef,
        collectionTitleButtonRef,
        confirmDialog,
        confirmOpen,
        confirmOpenRef: confirmOpenReference,
        deferredConditions,
        deferredOrderedNotes,
        focusTableAnchor,
        handleCollectionRenameKeyDown,
        handleDeleteCollectionAction,
        handleNewCollectionNameKeyDown,
        handleNewCollectionSubmit,
        lastVisibleDataColumnKey,
        noCollections,
        orderedNotes,
        renamingCollection,
        reorderHint,
        reorderRail,
        requestConfirmation,
        resetTableState,
        rowsPending,
        savingCollectionRename,
        searchColumns,
        selectAllRef: selectAllReference,
        selectedIdSet,
        selectedIds,
        selectedIdsRef,
        selectedNotes,
        selectionTabArmedRef,
        setCollectionActionError,
        setCollectionRenameDraft,
        setRemovedNoteIds,
        setSelectedIds,
        setShowShortcutsHelp,
        showShortcutsHelp,
        showingNewCollectionForm,
        someVisibleSelected,
        startCollectionRename,
        submitCollectionRename,
        toggleAllVisible,
        toggleNote,
        visibleColumns,
      };
    }
  };

export default useNotesTableUiState;
