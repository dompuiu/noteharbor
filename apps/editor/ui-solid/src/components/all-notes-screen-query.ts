import type AllNotesScreenTypes from "../lib/all-notes-screen-types";
import type DomainTypes from "../types/domain";
import type { JSX } from "@solidjs/web";
import type UiTypes from "../types/ui";
import allNotesColumnsModule from "../lib/all-notes-columns";
import allNotesRouteModule from "../lib/all-notes-route";
import allNotesScreenHelpers from "../lib/all-notes-screen-helpers";
import allNotesScreenModel from "../lib/all-notes-screen-model";
import collectTags from "../lib/tag-names";
import collectionsModule from "../lib/collections";
import confirmDialogModule from "./confirm-dialog";
import { createMemo } from "solid-js";
import noteViewModule from "../lib/note-view";
import tableColumnsModule from "../lib/table-columns";
import toastModule from "./toast";
import useAllNotesData from "../lib/use-all-notes-data";
import { useLocation } from "@solidjs/router";
import useTableViewState from "../lib/use-table-view-state";

type Collections = ReturnType<typeof collectionsModule.useCollections>;
type NotesData = ReturnType<typeof useAllNotesData>;
type Route = ReturnType<typeof allNotesRouteModule.useAllNotesRoute>;
type SavedSort = AllNotesScreenTypes["AllNotesSavedSort"];
type TableState = ReturnType<typeof useTableViewState>;
type FilterCondition = readonly DomainTypes.FilterCondition[];

interface AllNotesScreenServices {
  readonly collections: Collections;
  readonly confirmation: AllNotesScreenTypes["ConfirmationController"];
  readonly confirmationDialog: () => JSX.Element;
  readonly location: AllNotesScreenTypes["LocationSnapshot"];
  readonly notesData: NotesData;
  readonly toast: UiTypes.ToastHandle | undefined;
}

interface AllNotesPersistedView {
  readonly route: Route;
  readonly setSavedSort: (sort: SavedSort) => void;
  readonly tableState: TableState;
}

interface AllNotesSelection {
  readonly selectedCollection: () => DomainTypes.Collection | undefined;
  readonly selectedCollectionId: () => number | undefined;
}

interface AllNotesColumnState {
  readonly lastVisibleDataColumnKey: () => string | undefined;
  readonly searchColumns: () => readonly DomainTypes.TableColumn[];
  readonly visibleColumnKeys: () => readonly string[];
  readonly visibleColumns: () => readonly DomainTypes.TableColumn[];
}

interface AllNotesQueryBase {
  readonly collections: Collections;
  readonly columns: AllNotesColumnState;
  readonly notesData: NotesData;
  readonly persisted: AllNotesPersistedView;
  readonly selection: AllNotesSelection;
}

interface AllNotesQueryDetails {
  readonly conditions: () => FilterCondition;
  readonly counts: () => ReturnType<typeof allNotesScreenModel.countsFor>;
  readonly hasActiveFilters: () => boolean;
  readonly visibleNotes: () => readonly DomainTypes.Note[];
}

interface AllNotesStatus {
  readonly displayError: () => string;
  readonly isLoading: () => boolean;
  readonly subtitle: () => string;
  readonly tagNames: () => readonly string[];
}

const { allNotesColumns, allNotesDefaultSortKey } = allNotesColumnsModule,
  { withSort } = allNotesScreenHelpers,
  { allNotesScreenStorageKey, countsFor } = allNotesScreenModel,
  { useCollections } = collectionsModule,
  { useConfirmation } = confirmDialogModule,
  { applyNoteView } = noteViewModule,
  { columnsVisibleIn, searchColumnsFor } = tableColumnsModule,
  { useToastHost } = toastModule,
  useAllNotesScreenServices =
    function useAllNotesScreenServices(): AllNotesScreenServices {
      const collections = useCollections(),
        confirmation = useConfirmation(),
        location = useLocation(),
        notesData = useAllNotesData({
          collections: () => collections.collections,
          collectionsError: () => collections.collectionsError,
          loadingCollections: () => collections.loadingCollections,
        }),
        confirmationDialog = (): JSX.Element => confirmation.dialog,
        toast = useToastHost();
      return {
        collections,
        confirmation,
        confirmationDialog,
        location,
        notesData,
        toast,
      };
    },
  useAllNotesTableState = function useAllNotesTableState(): TableState {
    return useTableViewState({
      key: () => allNotesScreenStorageKey,
      load: () => allNotesColumnsModule.loadAllNotesTableState(),
      save: (_key, state): void => {
        allNotesColumnsModule.saveAllNotesTableState(state);
      },
    });
  },
  useAllNotesPersistence =
    function useAllNotesPersistence(): AllNotesPersistedView {
      const tableState = useAllNotesTableState(),
        readSavedSort = function readSavedSort(): SavedSort {
          return {
            sortDirection: tableState.state().sortDirection,
            sortKey: tableState.state().sortKey,
          };
        },
        setSavedSort = function setSavedSort(sort: SavedSort): void {
          tableState.setState((current) => withSort(current, sort));
        },
        route = allNotesRouteModule.useAllNotesRoute({
          savedSort: readSavedSort,
          setSavedSort,
        });
      return { route, setSavedSort, tableState };
    },
  useAllNotesSelection = function useAllNotesSelection(
    collections: Collections,
    route: Route,
  ): AllNotesSelection {
    const selectedCollectionMemo = function selectedCollectionMemo():
        | DomainTypes.Collection
        | undefined {
        return collections.collections.find(
          (entry) => entry.id === route.rawCollection(),
        );
      },
      selectedCollection = createMemo(selectedCollectionMemo),
      selectedCollectionId = (): number | undefined => selectedCollection()?.id;
    return { selectedCollection, selectedCollectionId };
  },
  useAllNotesColumnVisibility = function useAllNotesColumnVisibility(
    tableState: TableState,
  ): Pick<
    AllNotesColumnState,
    "searchColumns" | "visibleColumnKeys" | "visibleColumns"
  > {
    const visibleColumnKeys = (): readonly string[] =>
        tableState.state().visibleColumnKeys,
      visibleColumnsMemo =
        function visibleColumnsMemo(): readonly DomainTypes.TableColumn[] {
          return columnsVisibleIn(allNotesColumns, visibleColumnKeys());
        },
      searchColumnsMemo =
        function searchColumnsMemo(): readonly DomainTypes.TableColumn[] {
          return searchColumnsFor(visibleColumnKeys());
        },
      visibleColumns = createMemo(visibleColumnsMemo),
      searchColumns = createMemo(searchColumnsMemo);
    return { searchColumns, visibleColumnKeys, visibleColumns };
  },
  useAllNotesLastVisibleColumn = function useAllNotesLastVisibleColumn(
    visibleColumnKeys: () => readonly string[],
  ): () => string | undefined {
    const lastVisibleColumnMemo = function lastVisibleColumnMemo():
      | string
      | undefined {
      return allNotesColumnsModule.lastVisibleDataColumnKey(
        visibleColumnKeys(),
      );
    };
    return createMemo(lastVisibleColumnMemo);
  },
  useAllNotesColumnState = function useAllNotesColumnState(
    tableState: TableState,
  ): AllNotesColumnState {
    const visibility = useAllNotesColumnVisibility(tableState),
      lastVisibleDataColumnKey = useAllNotesLastVisibleColumn(
        visibility.visibleColumnKeys,
      );
    return { ...visibility, lastVisibleDataColumnKey };
  },
  useAllNotesQueryBase = function useAllNotesQueryBase(
    collections: Collections,
    notesData: NotesData,
  ): AllNotesQueryBase {
    const persisted = useAllNotesPersistence(),
      selection = useAllNotesSelection(collections, persisted.route),
      columns = useAllNotesColumnState(persisted.tableState);
    return { collections, columns, notesData, persisted, selection };
  },
  useAllNotesVisibleNotes = function useAllNotesVisibleNotes(
    base: AllNotesQueryBase,
    conditions: () => FilterCondition,
  ): () => readonly DomainTypes.Note[] {
    const visibleNotesMemo =
      function visibleNotesMemo(): readonly DomainTypes.Note[] {
        return applyNoteView(base.notesData.notes(), {
          collectionId: base.selection.selectedCollectionId(),
          collectionSortKey: allNotesDefaultSortKey,
          conditions: conditions(),
          searchColumns: base.columns.searchColumns(),
          sortDirection: base.persisted.route.sortDirection(),
          sortKey: base.persisted.route.sortKey(),
        });
      };
    return createMemo(visibleNotesMemo);
  },
  useAllNotesCounts = function useAllNotesCounts(
    collections: Collections,
    notesData: NotesData,
    visibleNotes: () => readonly DomainTypes.Note[],
  ): () => ReturnType<typeof countsFor> {
    const countsMemo = function countsMemo(): ReturnType<typeof countsFor> {
      return countsFor({
        collections: collections.collections,
        notes: notesData.notes(),
        shownCount: visibleNotes().length,
      });
    };
    return createMemo(countsMemo);
  },
  useAllNotesQueryDetails = function useAllNotesQueryDetails(
    base: AllNotesQueryBase,
  ): AllNotesQueryDetails {
    const conditions = (): FilterCondition => base.persisted.route.conditions(),
      hasActiveFilters = function hasActiveFilters(): boolean {
        return (
          base.selection.selectedCollectionId() !== undefined ||
          conditions().length > 0
        );
      },
      visibleNotes = useAllNotesVisibleNotes(base, conditions),
      counts = useAllNotesCounts(
        base.collections,
        base.notesData,
        visibleNotes,
      );
    return { conditions, counts, hasActiveFilters, visibleNotes };
  },
  useAllNotesStatusModel = function useAllNotesStatusModel(
    base: AllNotesQueryBase,
    details: AllNotesQueryDetails,
  ): AllNotesStatus {
    const { counts, hasActiveFilters } = details,
      displayError = (): string =>
        base.collections.collectionsError || base.notesData.loadError(),
      isLoading = (): boolean =>
        base.collections.loadingCollections || base.notesData.loading(),
      subtitle = (): string =>
        `${counts().countText(hasActiveFilters())} ${counts().scopeText}`,
      tagNamesMemo = function tagNamesMemo(): readonly string[] {
        return collectTags(base.notesData.notes());
      },
      tagNames = createMemo(tagNamesMemo);
    return { displayError, isLoading, subtitle, tagNames };
  },
  allNotesScreenQueryModule = {
    useAllNotesQueryBase,
    useAllNotesQueryDetails,
    useAllNotesScreenServices,
    useAllNotesStatusModel,
  };

export default allNotesScreenQueryModule;
