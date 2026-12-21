import {
  type RefObject,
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
  collectionId: number | undefined;
  currentRoute: TableRoute;
  filterBarRef: RefObject<{ focus: () => void; reset: () => void } | null>;
  initialConditions: () => DomainTypes.FilterCondition[];
  resetColumnScrollRef: RefObject<(() => void) | undefined>;
}

interface TableRouteResetOptions {
  collectionId: number | undefined;
  currentRoute: TableRoute;
  filterBarRef: UseTableFiltersOptions["filterBarRef"];
  resetColumnScrollRef: UseTableFiltersOptions["resetColumnScrollRef"];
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
  }: TableRouteResetOptions) {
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
  }: UseTableFiltersOptions) {
    // Filter chips: view state only. A cold-opened slideshow URL carries the
    // Chips so closing the slideshow returns to the same filtered table.
    const [conditions, setConditions] =
        useState<DomainTypes.FilterCondition[]>(initialConditions),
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
        ) {
          setConditions(next);
        },
        clearFiltersAndResetDraft = function clearFiltersAndResetDraft() {
          setConditions([]);
          filterBarRef.current?.reset();
        },
        clearAllFilters = function clearAllFilters() {
          setConditions([]);
        },
        applyTagFilter = function applyTagFilter(
          tagName: string,
          { replace = false }: { replace?: boolean } = {},
        ) {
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
