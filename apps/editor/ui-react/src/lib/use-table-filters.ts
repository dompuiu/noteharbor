import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import tableRouteModule, { type TableRoute } from "./table-route";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import noteViewModule from "./note-view";

interface UseTableFiltersOptions {
  readonly collectionId: number | undefined;
  readonly currentRoute: TableRoute;
  readonly filterBarRef: LockedReferenceObject<{
    readonly focus: () => void;
    readonly reset: () => void;
  } | null>;
  readonly initialConditions: () => readonly DomainTypes.FilterCondition[];
  readonly resetColumnScrollRef: LockedReferenceObject<
    (() => void) | undefined
  >;
}

interface TableRouteResetOptions {
  readonly collectionId: number | undefined;
  readonly currentRoute: TableRoute;
  readonly filterBarRef: UseTableFiltersOptions["filterBarRef"];
  readonly resetColumnScrollRef: UseTableFiltersOptions["resetColumnScrollRef"];
}

interface FilterConditionsState {
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly hadConditionsReference: LockedReferenceObject<boolean>;
  readonly setConditions: Dispatch<
    SetStateAction<readonly DomainTypes.FilterCondition[]>
  >;
}

type FilterConditionsUpdate = Dispatch<
  SetStateAction<readonly DomainTypes.FilterCondition[]>
>;

type FilterClearActions = Pick<
  UseTableFiltersResult,
  "clearAllFilters" | "clearFiltersAndResetDraft" | "handleConditionsChange"
>;

interface UseTableFiltersResult {
  readonly applyTagFilter: (
    tagName: string,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly clearAllFilters: () => void;
  readonly clearFiltersAndResetDraft: () => void;
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly handleConditionsChange: (
    next: TableViewTypes.ConditionsUpdater,
  ) => void;
  readonly hasActiveFilters: boolean;
  readonly setConditions: Dispatch<
    SetStateAction<readonly DomainTypes.FilterCondition[]>
  >;
}

// The Table screen's filter chips: the state, the two resets they answer to,
// And the updaters the chip rail and the rows call.
const { addTagCondition } = noteViewModule,
  { hasSlideshowContext } = tableRouteModule,
  hasSlideshowFilterContext = function hasSlideshowFilterContext(
    route: TableRoute,
  ): boolean {
    return route.kind === "slideshow" && hasSlideshowContext(route);
  },
  useTableRouteReset = function useTableRouteReset({
    collectionId,
    currentRoute,
    filterBarRef,
    resetColumnScrollRef,
  }: TableRouteResetOptions): void {
    const readCurrentRoute = useEffectEvent(() => currentRoute);

    useEffect(() => {
      resetColumnScrollRef.current?.();

      const route = readCurrentRoute();

      if (route.kind === "slideshow" && hasSlideshowContext(route)) {
        return;
      }

      filterBarRef.current?.reset();
    }, [collectionId, filterBarRef, resetColumnScrollRef]);
  },
  useFilterConditions = function useFilterConditions(
    initialConditions: () => readonly DomainTypes.FilterCondition[],
  ): FilterConditionsState {
    // Filter chips: view state only. A cold-opened slideshow URL carries the
    // Chips so closing the slideshow returns to the same filtered table.
    const [conditions, setConditions] =
        useState<readonly DomainTypes.FilterCondition[]>(initialConditions),
      hadConditionsReference = useRef(conditions.length > 0);

    return { conditions, hadConditionsReference, setConditions };
  },
  useCollectionFilterSync = function useCollectionFilterSync(
    options: UseTableFiltersOptions,
    setConditions: FilterConditionsUpdate,
  ): void {
    // Filters reset only when the viewed collection actually changes.
    const [filtersCollectionId, setFiltersCollectionId] = useState(
      options.collectionId,
    );
    if (filtersCollectionId === options.collectionId) {
      return;
    }
    setFiltersCollectionId(options.collectionId);
    if (!hasSlideshowFilterContext(options.currentRoute)) {
      setConditions([]);
    }
  },
  useFilterScrollReset = function useFilterScrollReset(
    conditions: readonly DomainTypes.FilterCondition[],
    hadConditionsReference: LockedReferenceObject<boolean>,
    resetColumnScrollReference: UseTableFiltersOptions["resetColumnScrollRef"],
  ): void {
    useEffect(() => {
      // Clearing the filters brings the whole table back: return the columns to
      // Their start edge so the collector sees the widest table.
      if (hadConditionsReference.current && conditions.length === 0) {
        resetColumnScrollReference.current?.();
      }
      Reflect.set(hadConditionsReference, "current", conditions.length > 0);
    }, [conditions, hadConditionsReference, resetColumnScrollReference]);
  },
  createFilterClearActions = function createFilterClearActions(
    state: FilterConditionsState,
    filterBarReference: UseTableFiltersOptions["filterBarRef"],
  ): FilterClearActions {
    return {
      clearAllFilters: function clearAllFilters(): void {
        state.setConditions([]);
      },
      clearFiltersAndResetDraft: function clearFiltersAndResetDraft(): void {
        state.setConditions([]);
        filterBarReference.current?.reset();
      },
      handleConditionsChange: function handleConditionsChange(
        next: TableViewTypes.ConditionsUpdater,
      ): void {
        state.setConditions(next);
      },
    };
  },
  createTagFilterAction = function createTagFilterAction(
    setConditions: FilterConditionsUpdate,
    resetColumnScrollReference: UseTableFiltersOptions["resetColumnScrollRef"],
  ): UseTableFiltersResult["applyTagFilter"] {
    return function applyTagFilter(
      tagName: string,
      { replace = false }: { readonly replace?: boolean } = {},
    ): void {
      setConditions((current) =>
        addTagCondition(current, tagName, { replace }),
      );
      resetColumnScrollReference.current?.();
    };
  },
  createFiltersResult = function createFiltersResult(
    state: FilterConditionsState,
    options: UseTableFiltersOptions,
  ): UseTableFiltersResult {
    const clearActions = createFilterClearActions(state, options.filterBarRef),
      applyTagFilter = createTagFilterAction(
        state.setConditions,
        options.resetColumnScrollRef,
      );

    return {
      applyTagFilter,
      ...clearActions,
      conditions: state.conditions,
      hasActiveFilters: state.conditions.length > 0,
      setConditions: state.setConditions,
    };
  },
  useTableFilters = function useTableFilters(
    options: UseTableFiltersOptions,
  ): UseTableFiltersResult {
    const state = useFilterConditions(options.initialConditions);

    useCollectionFilterSync(options, state.setConditions);
    useTableRouteReset(options);
    useFilterScrollReset(
      state.conditions,
      state.hadConditionsReference,
      options.resetColumnScrollRef,
    );
    return createFiltersResult(state, options);
  };

export default useTableFilters;
