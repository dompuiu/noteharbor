import { type Dispatch, type SetStateAction, useRef, useState } from "react";
import tableRouteModule, { type TableRoute } from "../lib/table-route";
import type NotesTableProperties from "./notes-table.types";
import type UiTypes from "../types/ui";
import toastModule from "./toast";
import useTableFilters from "../lib/use-table-filters";
import useTableNotes from "../lib/use-table-notes";
import useTableReferences from "../lib/use-table-references";
import useTableViewState from "../lib/use-table-view-state";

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

interface DataHookRoute {
  readonly currentRoute: TableRoute;
  readonly initialRoute: TableRoute;
  readonly location: {
    readonly hash: string;
    readonly pathname: string;
    readonly search: string;
    readonly state: unknown;
  };
}

interface ToastBridge {
  readonly actionError: string;
  readonly localToastRef: LockedReferenceObject<UiTypes.ToastHandle | null>;
  readonly setActionError: Dispatch<SetStateAction<string>>;
  readonly shellToastRef:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
  readonly showToast: (message: LockedReactNode) => void;
  readonly toastRef: LockedReferenceObject<UiTypes.ToastHandle | null>;
}

interface NotesTableDataState {
  readonly filters: ReturnType<typeof useTableFilters>;
  readonly references: ReturnType<typeof useTableReferences>;
  readonly tableState: ReturnType<typeof useTableViewState> &
    ReturnType<typeof useTableNotes>;
  readonly toastBridge: ToastBridge;
}

type DataReferences = ReturnType<typeof useTableReferences>;
type FiltersState = ReturnType<typeof useTableFilters>;
type FiltersOptions = Parameters<typeof useTableFilters>[0];
type TableNotesOptions = Parameters<typeof useTableNotes>[0];
type ViewStateOptions = Parameters<typeof useTableViewState>[0];

const { conditionsFromRoute } = tableRouteModule,
  { useToastHost } = toastModule,
  useDataReferences = function useDataReferences(): DataReferences {
    return useTableReferences();
  },
  buildFiltersOptions = function buildFiltersOptions(
    properties: DataHookProperties,
    route: DataHookRoute,
    references: DataReferences,
  ): FiltersOptions {
    return {
      collectionId: properties.collectionId,
      currentRoute: route.currentRoute,
      filterBarRef: references.filterBarRef,
      initialConditions: (): ReturnType<typeof conditionsFromRoute> =>
        conditionsFromRoute(route.initialRoute),
      resetColumnScrollRef: references.resetColumnScrollRef,
    };
  },
  useDataReferencesAndFilters = function useDataReferencesAndFilters(
    properties: DataHookProperties,
    route: DataHookRoute,
    references: DataReferences,
  ): DataReferences & FiltersState {
    const filters = useTableFilters(
      buildFiltersOptions(properties, route, references),
    );
    return { ...references, ...filters };
  },
  buildViewStateOptions = function buildViewStateOptions(
    properties: DataHookProperties,
    initialRoute: TableRoute,
    setConditions: FiltersState["setConditions"],
  ): ViewStateOptions {
    return {
      collectionId: properties.collectionId,
      collections: properties.collections,
      collectionsError: properties.collectionsError,
      initialRoute,
      loadingCollections: properties.loadingCollections,
      setConditions,
    };
  },
  buildTableNotesOptions = function buildTableNotesOptions(
    properties: DataHookProperties,
  ): TableNotesOptions {
    return {
      collectionId: properties.collectionId,
      collections: properties.collections,
      loadingCollections: properties.loadingCollections,
      onNoteCountChange: properties.onNoteCountChange,
    };
  },
  useDataTableState = function useDataTableState(
    properties: DataHookProperties,
    route: DataHookRoute,
    filtersState: FiltersState,
  ): ReturnType<typeof useTableViewState> & ReturnType<typeof useTableNotes> {
    const viewState = useTableViewState(
        buildViewStateOptions(
          properties,
          route.initialRoute,
          filtersState.setConditions,
        ),
      ),
      notesState = useTableNotes(buildTableNotesOptions(properties));
    return { ...notesState, ...viewState };
  },
  useToastBridge = function useToastBridge(): ToastBridge {
    const [actionError, setActionError] = useState(""),
      shellToastReference = useToastHost(),
      localToastReference = useRef<UiTypes.ToastHandle | null>(null),
      toastReference = shellToastReference ?? localToastReference;
    return {
      actionError,
      localToastRef: localToastReference,
      setActionError,
      shellToastRef: shellToastReference,
      showToast: (message: LockedReactNode): void => {
        toastReference.current?.show(message);
      },
      toastRef: toastReference,
    };
  },
  useNotesTableDataState = function useNotesTableDataState(
    properties: DataHookProperties,
    route: DataHookRoute,
  ): NotesTableDataState {
    const references = useDataReferences(),
      filters = useDataReferencesAndFilters(properties, route, references),
      tableState = useDataTableState(properties, route, filters),
      toastBridge = useToastBridge();
    return { filters, references, tableState, toastBridge };
  },
  notesTableDataHookStateModule = {
    useNotesTableDataState,
  };

export default notesTableDataHookStateModule;
