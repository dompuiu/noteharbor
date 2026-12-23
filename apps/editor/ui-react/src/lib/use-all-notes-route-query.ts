import { useLocation, useSearchParams } from "react-router-dom";
import type DomainTypes from "../types/domain";
import allNotesRouteModel from "./all-notes-route-model";
import noteViewModule from "./note-view";

interface SavedSort {
  readonly sortKey: string | undefined;
  readonly sortDirection: DomainTypes.SortDirection;
}

interface AllNotesRouteQueryOptions {
  readonly savedSort: SavedSort;
  readonly setSavedSort: (sort: SavedSort) => void;
}

interface AllNotesRouteQuery {
  readonly allNotesUrl: (hash?: string) => {
    readonly hash: string;
    readonly pathname: string;
    readonly search: string;
  };
  readonly clearSortParam: () => void;
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly handleApplyTagFilter: (
    tagName: string,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly handleClearFilters: () => void;
  readonly handleCollectionChange: (value: string) => void;
  readonly handleConditionsChange: (
    updater:
      | readonly DomainTypes.FilterCondition[]
      | ((
          current: readonly DomainTypes.FilterCondition[],
        ) => readonly DomainTypes.FilterCondition[]),
  ) => void;
  readonly handleResetView: () => void;
  readonly handleSort: (key: string) => void;
  readonly locationHash: string;
  readonly rawCollection: number;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
}

const { addTagCondition, parseConditionsParam, serializeConditions } =
    noteViewModule,
  { normalizeSortKey, resolveSortState } = allNotesRouteModel,
  useAllNotesRouteQuery = function useAllNotesRouteQuery({
    savedSort,
    setSavedSort,
  }: AllNotesRouteQueryOptions): AllNotesRouteQuery {
    const location = useLocation(),
      [searchParameters, setSearchParameters] = useSearchParams(),
      conditionsParameter = searchParameters.get("fc") ?? "",
      conditions: readonly DomainTypes.FilterCondition[] =
        parseConditionsParam(conditionsParameter),
      rawCollection = Number(searchParameters.get("collection") ?? Number.NaN),
      routeSortKey = normalizeSortKey(
        searchParameters.get("sort") ?? undefined,
      ),
      hasRouteSort = searchParameters.has("sort"),
      { sortDirection, sortKey } = resolveSortState({
        dirParam: searchParameters.get("dir"),
        hasRouteSort,
        routeSortKey,
        savedSort,
      }),
      allNotesUrl = function allNotesUrl(hash = ""): {
        pathname: string;
        search: string;
        hash: string;
      } {
        return {
          hash,
          pathname: location.pathname,
          search: location.search,
        };
      },
      updateParameter = function updateParameter(
        name: string,
        value: string | number | undefined,
      ): void {
        setSearchParameters(
          (current: Readonly<URLSearchParams>) => {
            const next = new URLSearchParams(current);

            if (value === undefined || value === "") {
              next.delete(name);
            } else {
              next.set(name, String(value));
            }

            return next;
          },
          { replace: true },
        );
      },
      handleConditionsChange = function handleConditionsChange(
        updater:
          | readonly DomainTypes.FilterCondition[]
          | ((
              current: readonly DomainTypes.FilterCondition[],
            ) => readonly DomainTypes.FilterCondition[]),
      ): void {
        setSearchParameters(
          (current: Readonly<URLSearchParams>) => {
            const currentConditions = parseConditionsParam(
                current.get("fc") ?? "",
              ),
              next = new URLSearchParams(current);

            let nextConditions = currentConditions;
            if (typeof updater === "function") {
              nextConditions = updater(currentConditions);
            } else {
              nextConditions = updater;
            }

            if (nextConditions.length > 0) {
              next.set("fc", serializeConditions(nextConditions));
            } else {
              next.delete("fc");
            }

            return next;
          },
          { replace: true },
        );
      },
      handleSort = function handleSort(key: string): void {
        let nextSortKey: string | undefined = key,
          nextSortDirection: DomainTypes.SortDirection = "asc";

        if (sortKey === key) {
          if (sortDirection === "asc") {
            nextSortDirection = "desc";
          } else {
            nextSortKey = undefined;
          }
        }

        setSavedSort({
          sortDirection: nextSortDirection,
          sortKey: nextSortKey,
        });
        setSearchParameters(
          (current: Readonly<URLSearchParams>) => {
            const next = new URLSearchParams(current);

            if (nextSortKey === undefined) {
              next.delete("sort");
              next.delete("dir");
            } else {
              next.set("sort", nextSortKey);
              next.set("dir", nextSortDirection);
            }

            return next;
          },
          { replace: true },
        );
      },
      handleClearFilters = function handleClearFilters(): void {
        setSearchParameters(
          (current: Readonly<URLSearchParams>) => {
            const next = new URLSearchParams(current);
            next.delete("collection");
            next.delete("fc");
            return next;
          },
          { replace: true },
        );
      },
      clearSortParameter = function clearSortParameter(): void {
        setSearchParameters(
          (current: Readonly<URLSearchParams>) => {
            const next = new URLSearchParams(current);
            next.delete("sort");
            next.delete("dir");
            return next;
          },
          { replace: true },
        );
      },
      handleResetView = function handleResetView(): void {
        setSavedSort({ sortDirection: "asc", sortKey: undefined });
        setSearchParameters(
          (current: Readonly<URLSearchParams>) => {
            const next = new URLSearchParams(current);
            next.delete("collection");
            next.delete("fc");
            next.delete("sort");
            next.delete("dir");
            return next;
          },
          { replace: true },
        );
      },
      handleCollectionChange = function handleCollectionChange(
        value: string,
      ): void {
        updateParameter("collection", value);
      },
      handleApplyTagFilter = function handleApplyTagFilter(
        tagName: string,
        { replace = false }: { readonly replace?: boolean } = {},
      ): void {
        handleConditionsChange((current) =>
          addTagCondition(current, tagName, { replace }),
        );
      };

    return {
      allNotesUrl,
      clearSortParam: clearSortParameter,
      conditions,
      handleApplyTagFilter,
      handleClearFilters,
      handleCollectionChange,
      handleConditionsChange,
      handleResetView,
      handleSort,
      locationHash: location.hash,
      rawCollection,
      sortDirection,
      sortKey,
    };
  };

export default useAllNotesRouteQuery;
