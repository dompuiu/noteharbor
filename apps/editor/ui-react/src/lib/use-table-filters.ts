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

// The Table screen's filter chips: the state, the two resets they answer to,
// And the updaters the chip rail and the rows call.
const { addTagCondition } = noteViewModule,
  { hasSlideshowContext } = tableRouteModule,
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
  useTableFilters = function useTableFilters({
    collectionId,
    currentRoute,
    filterBarRef,
    initialConditions,
    resetColumnScrollRef,
  }: UseTableFiltersOptions): {
    applyTagFilter: (
      tagName: string,
      options?: { readonly replace?: boolean },
    ) => void;
    clearAllFilters: () => void;
    clearFiltersAndResetDraft: () => void;
    conditions: readonly DomainTypes.FilterCondition[];
    handleConditionsChange: (next: TableViewTypes.ConditionsUpdater) => void;
    hasActiveFilters: boolean;
    setConditions: Dispatch<
      SetStateAction<readonly DomainTypes.FilterCondition[]>
    >;
  } {
    // Filter chips: view state only. A cold-opened slideshow URL carries the
    // Chips so closing the slideshow returns to the same filtered table.
    const [conditions, setConditions] =
        useState<readonly DomainTypes.FilterCondition[]>(initialConditions),
      hadConditionsReference = useRef(conditions.length > 0),
      hasActiveFilters = conditions.length > 0,
      // Filters reset only when the viewed collection actually changes. Route
      // Changes (opening/closing the slideshow) leave them alone, and while a
      // Slideshow URL with filter+sort context is open the URL owns them.
      [filtersCollectionId, setFiltersCollectionId] = useState(collectionId);
    if (filtersCollectionId !== collectionId) {
      setFiltersCollectionId(collectionId);
      if (!(
        currentRoute.kind === "slideshow" && hasSlideshowContext(currentRoute)
      )) {
        setConditions([]);
      }
    }

    useTableRouteReset({
      collectionId,
      currentRoute,
      filterBarRef,
      resetColumnScrollRef,
    });

    useEffect(() => {
      // Clearing the filters brings the whole table back: return the columns to
      // Their start edge so the collector sees the widest table, not the pan
      // Position that belonged to the filtered view.
      if (hadConditionsReference.current && conditions.length === 0) {
        resetColumnScrollRef.current?.();
      }

      hadConditionsReference.current = conditions.length > 0;
    }, [conditions, resetColumnScrollRef]);

    {
      const handleConditionsChange = function handleConditionsChange(
          next: TableViewTypes.ConditionsUpdater,
        ): void {
          setConditions(next);
        },
        clearFiltersAndResetDraft = function clearFiltersAndResetDraft(): void {
          setConditions([]);
          filterBarRef.current?.reset();
        },
        clearAllFilters = function clearAllFilters(): void {
          setConditions([]);
        },
        applyTagFilter = function applyTagFilter(
          tagName: string,
          { replace = false }: { readonly replace?: boolean } = {},
        ): void {
          setConditions((current) =>
            addTagCondition(current, tagName, { replace }),
          );

          resetColumnScrollRef.current?.();
        };

      return {
        applyTagFilter,
        clearAllFilters,
        clearFiltersAndResetDraft,
        conditions,
        handleConditionsChange,
        hasActiveFilters,
        setConditions,
      };
    }
  };

export default useTableFilters;
