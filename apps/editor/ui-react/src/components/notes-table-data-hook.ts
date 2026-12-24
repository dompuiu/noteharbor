import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type { NavigateFunction } from "react-router-dom";
import type NotesTableProperties from "./notes-table.types";
import type { TableRoute } from "../lib/table-route";
import type TableViewTypes from "../types/table-view";
import type UiTypes from "../types/ui";
import notesTableDataHandoffModule from "./notes-table-data-handoff";
import notesTableDataHookStateModule from "./notes-table-data-hook-state";
import type useTableReferences from "../lib/use-table-references";

interface NotesTableLocation {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
  readonly state: unknown;
}

interface DataHookRoute {
  readonly currentRoute: TableRoute;
  readonly initialRoute: TableRoute;
  readonly location: NotesTableLocation;
}

type DataHookProperties = Readonly<
  Pick<
    NotesTableProperties,
    | "collectionId"
    | "collections"
    | "collectionsError"
    | "loadingCollections"
    | "onNoteCountChange"
  >
>;

type NotesTableDataResult = ReturnType<typeof useTableReferences> & {
  readonly actionError: string;
  readonly applyTagFilter: (
    tagName: string,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly bumpCollectionNoteCount: (
    destinationCollectionId: number,
    delta: number,
  ) => void;
  readonly clearAllFilters: () => void;
  readonly clearFiltersAndResetDraft: () => void;
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly currentRoute: TableRoute;
  readonly handleConditionsChange: (
    next: TableViewTypes.ConditionsUpdater,
  ) => void;
  readonly hasActiveFilters: boolean;
  readonly loadError: string;
  readonly loadNotes: () => Promise<readonly DomainTypes.Note[]>;
  readonly loading: boolean;
  readonly localToastRef: LockedReferenceObject<UiTypes.ToastHandle | null>;
  readonly location: NotesTableLocation;
  readonly navigate: NavigateFunction;
  readonly notes: readonly DomainTypes.Note[];
  readonly notesCollectionIdRef: LockedReferenceObject<number | undefined>;
  readonly notesRef: LockedReferenceObject<readonly DomainTypes.Note[]>;
  readonly pendingHighlightNoteIdsRef: LockedReferenceObject<
    readonly number[] | undefined
  >;
  readonly resetSort: () => void;
  readonly retryNotesLoad: () => void;
  readonly setActionError: Dispatch<SetStateAction<string>>;
  readonly setConditions: Dispatch<
    SetStateAction<readonly DomainTypes.FilterCondition[]>
  >;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
  readonly shellToastRef:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly toastRef: LockedReferenceObject<UiTypes.ToastHandle | null>;
  readonly toggleColumnVisibility: (key: string) => void;
  readonly toggleSort: (key: string) => void;
  readonly visibleColumnKeys: readonly string[];
};

const { useTableHandoff } = notesTableDataHandoffModule,
  { useNotesTableDataState } = notesTableDataHookStateModule,
  buildDataHookResult = function buildDataHookResult(
    state: LockNode<ReturnType<typeof useNotesTableDataState>>,
    handoff: LockNode<ReturnType<typeof useTableHandoff>>,
    route: Readonly<DataHookRoute>,
  ): NotesTableDataResult {
    return {
      ...state.references,
      ...state.filters,
      ...state.tableState,
      ...state.toastBridge,
      currentRoute: route.currentRoute,
      location: route.location,
      navigate: handoff.navigate,
      pendingHighlightNoteIdsRef: handoff.pendingHighlightNoteIdsRef,
    };
  },
  useNotesTableData = function useNotesTableData(
    properties: DataHookProperties,
    route: DataHookRoute,
  ): NotesTableDataResult {
    const state = useNotesTableDataState(properties, route),
      handoff = useTableHandoff({
        location: route.location,
        resetSort: state.tableState.resetSort,
        showToast: state.toastBridge.showToast,
      });
    return buildDataHookResult(state, handoff, route);
  };

export default useNotesTableData;
