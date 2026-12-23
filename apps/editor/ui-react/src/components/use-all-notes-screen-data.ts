import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import allNotesColumnsModule from "../lib/all-notes-columns";
import collectTagNames from "../lib/tag-names";
import collectionsModule from "../lib/collections";
import confirmDialogModule from "./confirm-dialog";
import noteViewModule from "../lib/note-view";
import tableColumnsModule from "../lib/table-columns";
import tableRouteModule from "../lib/table-route";
import toastModule from "./toast";
import useAllNotes from "../lib/use-all-notes";
import useAllNotesCounts from "../lib/use-all-notes-counts";
import useAllNotesRoute from "../lib/use-all-notes-route";
import useAllNotesSlideshow from "../lib/use-all-notes-slideshow";
import useAllNotesTableState from "../lib/use-all-notes-table-state";

interface ViewInputs {
  readonly collectionId: number | undefined;
  readonly collectionSortKey: string;
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly notes: readonly DomainTypes.Note[];
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
}

interface EditingNote {
  readonly collectionId: number;
  readonly id: number;
}

interface CollectionOption {
  readonly label: string;
  readonly value: string;
}

type CollectionOptions = readonly CollectionOption[];

const {
    allNotesColumns,
    allNotesDefaultSortKey,
    lastVisibleAllNotesDataColumnKey,
  } = allNotesColumnsModule,
  { columnsVisibleIn, searchColumnsFor } = tableColumnsModule,
  { applyNoteView } = noteViewModule,
  { previewKinds } = tableRouteModule,
  { useCollections } = collectionsModule,
  { useConfirmation } = confirmDialogModule,
  { useToastHost } = toastModule,
  useAllNotesScreenData = function useAllNotesScreenData(): {
    readonly canResetView: boolean;
    readonly collectionCount: number;
    readonly collectionOptions: CollectionOptions;
    readonly collectionsError: string;
    readonly conditions: readonly DomainTypes.FilterCondition[];
    readonly confirm: ReturnType<typeof useConfirmation>["confirm"];
    readonly confirmDialog: LockedReactNode;
    readonly confirmOpen: boolean;
    readonly creatingNote: boolean;
    readonly deferredConditions: readonly DomainTypes.FilterCondition[];
    readonly displayError: string;
    readonly editingNote: EditingNote | undefined;
    readonly editorDirtyReference: LockedReferenceObject<boolean>;
    readonly handleEditorDirtyChange: (isDirty: boolean) => void;
    readonly hasActiveFilters: boolean;
    readonly imagePreviewOpenReference: LockedReferenceObject<boolean>;
    readonly isEmptyLibrary: boolean;
    readonly isRowsPending: boolean;
    readonly lastVisibleDataColumnKey: string | undefined;
    readonly loading: boolean;
    readonly notes: readonly DomainTypes.Note[];
    readonly previewKind: string | undefined;
    readonly refreshCollections: ReturnType<
      typeof useCollections
    >["refreshCollections"];
    readonly reload: () => void;
    readonly route: ReturnType<typeof useAllNotesRoute>;
    readonly searchColumns: readonly DomainTypes.TableColumn[];
    readonly selectedCollection: DomainTypes.Collection | undefined;
    readonly selectedCollectionId: number | undefined;
    readonly setCreatingNote: Dispatch<SetStateAction<boolean>>;
    readonly setEditingNote: Dispatch<SetStateAction<EditingNote | undefined>>;
    readonly setImagePreviewOpen: (isOpen: boolean) => void;
    readonly setSavedSort: ReturnType<
      typeof useAllNotesTableState
    >["setSavedSort"];
    readonly setVisibleColumnKeys: ReturnType<
      typeof useAllNotesTableState
    >["setVisibleColumnKeys"];
    readonly slideshowActive: boolean;
    readonly slideshowIndex: number;
    readonly slideshowNotes: readonly DomainTypes.Note[];
    readonly slideshowOpen: boolean;
    readonly sortDirection: DomainTypes.SortDirection;
    readonly sortKey: string | undefined;
    readonly subtitle: string;
    readonly tagNames: readonly string[];
    readonly toastHostReference:
      | LockedReferenceObject<UiTypes.ToastHandle | null>
      | undefined;
    readonly totalCount: number;
    readonly visibleColumnKeys: readonly string[];
    readonly visibleColumns: readonly DomainTypes.TableColumn[];
    readonly visibleNotes: readonly DomainTypes.Note[];
  } {
    const {
        collections,
        collectionsError,
        loadingCollections,
        refreshCollections,
      } = useCollections(),
      [creatingNote, setCreatingNote] = useState(false),
      [editingNote, setEditingNote] = useState<EditingNote | undefined>(),
      imagePreviewOpenReference = useRef(false),
      editorDirtyReference = useRef(false),
      toastHostReference = useToastHost(),
      {
        confirm,
        dialog: confirmDialog,
        isOpen: confirmOpen,
      } = useConfirmation(),
      handleEditorDirtyChange = useCallback((isDirty: boolean) => {
        editorDirtyReference.current = isDirty;
      }, []),
      setImagePreviewOpen = useCallback((isOpen: boolean) => {
        imagePreviewOpenReference.current = isOpen;
      }, []),
      { savedSort, setSavedSort, setVisibleColumnKeys, visibleColumnKeys } =
        useAllNotesTableState(),
      { loadError, notes, notesLoading, reload, reloadToken } = useAllNotes({
        collections,
        collectionsError,
        loadingCollections,
      }),
      route = useAllNotesRoute({
        previewKinds: [...previewKinds],
        savedSort,
        setSavedSort,
      }),
      {
        conditions,
        previewKind,
        slideshowActive,
        slideshowNoteId,
        sortDirection,
        sortKey,
      } = route,
      selectedCollection =
        collections.find((entry) => entry.id === route.rawCollection) ??
        undefined,
      selectedCollectionId = selectedCollection?.id ?? undefined,
      visibleColumns = useMemo<readonly DomainTypes.TableColumn[]>(
        () => columnsVisibleIn(allNotesColumns, visibleColumnKeys),
        [visibleColumnKeys],
      ),
      // The All-fields chip and Find only search the columns the collector can
      // See, so a hidden column can never keep hiding rows.
      searchColumns = useMemo<readonly DomainTypes.TableColumn[]>(
        () => searchColumnsFor(visibleColumnKeys),
        [visibleColumnKeys],
      );
    {
      // The sort/filter pass over the whole library is the expensive part of a
      // Commit, so it runs against deferred inputs: the chip, sort and collection
      // Controls paint first, and the new row set lands in a background render.
      const viewInputs = useMemo<ViewInputs>(() => {
          const returnValue = {
            collectionId: selectedCollectionId,
            collectionSortKey: allNotesDefaultSortKey,
            conditions,
            notes,
            searchColumns,
            sortDirection,
            sortKey,
          };
          return returnValue;
        }, [
          conditions,
          notes,
          searchColumns,
          selectedCollectionId,
          sortDirection,
          sortKey,
        ]),
        deferredView = useDeferredValue(viewInputs),
        visibleNotes = useMemo(
          () => applyNoteView(deferredView.notes, deferredView),
          [deferredView],
        ),
        deferredConditions = deferredView.conditions,
        isRowsPending = deferredView !== viewInputs,
        tagNames = useMemo(() => collectTagNames(notes), [notes]),
        hasActiveFilters =
          Boolean(selectedCollectionId) || conditions.length > 0,
        shownCount = visibleNotes.length,
        {
          collectionCount,
          collectionOptions,
          countText,
          scopeText,
          totalCount,
        } = useAllNotesCounts({ collections, notes, shownCount }),
        loading = loadingCollections || notesLoading,
        displayError = collectionsError || loadError,
        // A library with no notes anywhere is empty even when a stale link carries
        // Filters: the empty state must not claim the filters hid things that never
        // Existed.
        isEmptyLibrary = totalCount === 0,
        // The heading's subtitle: the counts and the scope, as they read above the
        // Card.
        subtitle = `${countText(hasActiveFilters)} ${scopeText}`,
        canResetView = hasActiveFilters || sortKey !== undefined,
        lastVisibleDataColumnKey =
          lastVisibleAllNotesDataColumnKey(visibleColumnKeys),
        slideshowIndex = visibleNotes.findIndex(
          (note) =>
            slideshowNoteId !== undefined && note.id === slideshowNoteId,
        ),
        // A collections refresh replaces the rows the detail cache was filled from,
        // So the cache key covers both the reload counter and the collection set.
        collectionsKey = collections.map((entry) => entry.id).join(","),
        { slideshowNotes, slideshowOpen } = useAllNotesSlideshow({
          loading,
          onMissingNote: route.handleCloseSlideshow,
          resetKey: `${reloadToken}:${collectionsKey}`,
          rowsPending: isRowsPending,
          slideshowActive,
          slideshowIndex,
          visibleNotes,
        });

      return {
        canResetView,
        collectionCount,
        collectionOptions,
        collectionsError,
        conditions,
        confirm,
        confirmDialog,
        confirmOpen,
        creatingNote,
        deferredConditions,
        displayError,
        editingNote,
        editorDirtyReference,
        handleEditorDirtyChange,
        hasActiveFilters,
        imagePreviewOpenReference,
        isEmptyLibrary,
        isRowsPending,
        lastVisibleDataColumnKey,
        loading,
        notes,
        previewKind,
        refreshCollections,
        reload,
        route,
        searchColumns,
        selectedCollection,
        selectedCollectionId,
        setCreatingNote,
        setEditingNote,
        setImagePreviewOpen,
        setSavedSort,
        setVisibleColumnKeys,
        slideshowActive,
        slideshowIndex,
        slideshowNotes,
        slideshowOpen,
        sortDirection,
        sortKey,
        subtitle,
        tagNames,
        toastHostReference,
        totalCount,
        visibleColumnKeys,
        visibleColumns,
        visibleNotes,
      };
    }
  };

export default useAllNotesScreenData;
