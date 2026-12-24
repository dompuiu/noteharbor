import type AllNotesRouteQueryTypes from "./all-notes-route-query-types";
import type DomainTypes from "../types/domain";
import allNotesRouteModel from "./all-notes-route-model";
import noteViewModule from "./note-view";

type AllNotesRouteQuery = AllNotesRouteQueryTypes["AllNotesRouteQuery"];
type AllNotesRouteQueryOptions =
  AllNotesRouteQueryTypes["AllNotesRouteQueryOptions"];
type FilterConditionsUpdater =
  AllNotesRouteQueryTypes["FilterConditionsUpdater"];
type RouteLocation = AllNotesRouteQueryTypes["RouteLocation"];
type RouteQueryActions = AllNotesRouteQueryTypes["RouteQueryActions"];
type RouteQueryContext = AllNotesRouteQueryTypes["RouteQueryContext"];
type RouteQuerySearch = AllNotesRouteQueryTypes["RouteQuerySearch"];
type RouteSearchState = AllNotesRouteQueryTypes["RouteSearchState"];
type SavedSort = AllNotesRouteQueryTypes["SavedSort"];
type SearchParametersReader = AllNotesRouteQueryTypes["SearchParametersReader"];
type SearchParametersSetter = AllNotesRouteQueryTypes["SearchParametersSetter"];
type SearchParametersUpdater =
  AllNotesRouteQueryTypes["SearchParametersUpdater"];

const { addTagCondition, parseConditionsParam, serializeConditions } =
    noteViewModule,
  { normalizeSortKey, resolveSortState } = allNotesRouteModel,
  updateSearchParameters = function updateSearchParameters(
    setSearchParameters: SearchParametersSetter,
    update: SearchParametersUpdater,
  ): void {
    setSearchParameters(update, { replace: true });
  },
  parameterUpdate = function parameterUpdate(
    name: string,
    value: string | number | undefined,
  ): SearchParametersUpdater {
    return (current): URLSearchParams => {
      const next = new URLSearchParams(current);

      if (value === undefined || value === "") {
        next.delete(name);
      } else {
        next.set(name, String(value));
      }
      return next;
    };
  },
  deleteSearchParameters = function deleteSearchParameters(
    names: readonly string[],
  ): SearchParametersUpdater {
    return (current): URLSearchParams => {
      const next = new URLSearchParams(current);

      for (const name of names) {
        next.delete(name);
      }
      return next;
    };
  },
  resolveNextConditions = function resolveNextConditions(
    updater: FilterConditionsUpdater,
    currentConditions: readonly DomainTypes.FilterCondition[],
  ): readonly DomainTypes.FilterCondition[] {
    if (typeof updater === "function") {
      return updater(currentConditions);
    }
    return updater;
  },
  conditionsUpdate = function conditionsUpdate(
    updater: FilterConditionsUpdater,
  ): SearchParametersUpdater {
    return (current): URLSearchParams => {
      const currentConditions = parseConditionsParam(current.get("fc") ?? ""),
        next = new URLSearchParams(current),
        nextConditions = resolveNextConditions(updater, currentConditions);

      if (nextConditions.length > 0) {
        next.set("fc", serializeConditions(nextConditions));
      } else {
        next.delete("fc");
      }
      return next;
    };
  },
  sortUpdate = function sortUpdate(
    nextSortKey: string | undefined,
    nextSortDirection: DomainTypes.SortDirection,
  ): SearchParametersUpdater {
    return (current): URLSearchParams => {
      const next = new URLSearchParams(current);

      if (nextSortKey === undefined) {
        next.delete("sort");
        next.delete("dir");
      } else {
        next.set("sort", nextSortKey);
        next.set("dir", nextSortDirection);
      }
      return next;
    };
  },
  nextSortState = function nextSortState(
    key: string,
    currentSortKey: string | undefined,
    currentSortDirection: DomainTypes.SortDirection,
  ): SavedSort {
    if (currentSortKey !== key) {
      return { sortDirection: "asc", sortKey: key };
    }
    if (currentSortDirection === "asc") {
      return { sortDirection: "desc", sortKey: key };
    }
    return { sortDirection: "asc", sortKey: undefined };
  },
  makeAllNotesUrl = function makeAllNotesUrl(
    location: RouteLocation,
  ): AllNotesRouteQuery["allNotesUrl"] {
    return function allNotesUrl(hash = ""): {
      readonly hash: string;
      readonly pathname: string;
      readonly search: string;
    } {
      return {
        hash,
        pathname: location.pathname,
        search: location.search,
      };
    };
  },
  resolveRouteSearchState = function resolveRouteSearchState(
    options: AllNotesRouteQueryOptions,
    searchParameters: SearchParametersReader,
  ): RouteSearchState {
    const conditions = parseConditionsParam(searchParameters.get("fc") ?? ""),
      rawCollection = Number(searchParameters.get("collection") ?? Number.NaN),
      routeSortKey = normalizeSortKey(
        searchParameters.get("sort") ?? undefined,
      ),
      hasRouteSort = searchParameters.has("sort"),
      { sortDirection, sortKey } = resolveSortState({
        dirParam: searchParameters.get("dir"),
        hasRouteSort,
        routeSortKey,
        savedSort: options.savedSort,
      });
    return { conditions, rawCollection, sortDirection, sortKey };
  },
  clearSortAction = function clearSortAction(context: RouteQueryContext): void {
    updateSearchParameters(
      context.search.setSearchParameters,
      deleteSearchParameters(["sort", "dir"]),
    );
  },
  clearFiltersAction = function clearFiltersAction(
    context: RouteQueryContext,
  ): void {
    updateSearchParameters(
      context.search.setSearchParameters,
      deleteSearchParameters(["collection", "fc"]),
    );
  },
  resetViewAction = function resetViewAction(context: RouteQueryContext): void {
    context.options.setSavedSort({ sortDirection: "asc", sortKey: undefined });
    updateSearchParameters(
      context.search.setSearchParameters,
      deleteSearchParameters(["collection", "fc", "sort", "dir"]),
    );
  },
  collectionChangeAction = function collectionChangeAction(
    context: RouteQueryContext,
    value: string,
  ): void {
    updateSearchParameters(
      context.search.setSearchParameters,
      parameterUpdate("collection", value),
    );
  },
  conditionsChangeAction = function conditionsChangeAction(
    context: RouteQueryContext,
    updater: FilterConditionsUpdater,
  ): void {
    updateSearchParameters(
      context.search.setSearchParameters,
      conditionsUpdate(updater),
    );
  },
  applyTagFilterAction = function applyTagFilterAction(
    context: RouteQueryContext,
    tagName: string,
    { replace = false }: { readonly replace?: boolean } = {},
  ): void {
    conditionsChangeAction(context, (current) =>
      addTagCondition(current, tagName, { replace }),
    );
  },
  sortAction = function sortAction(
    context: RouteQueryContext,
    key: string,
  ): void {
    const next = nextSortState(
      key,
      context.state.sortKey,
      context.state.sortDirection,
    );

    context.options.setSavedSort(next);
    updateSearchParameters(
      context.search.setSearchParameters,
      sortUpdate(next.sortKey, next.sortDirection),
    );
  },
  createRouteQueryActions = function createRouteQueryActions(
    options: AllNotesRouteQueryOptions,
    search: RouteQuerySearch,
    state: RouteSearchState,
  ): RouteQueryActions {
    const context = { options, search, state };

    return {
      clearSortParam: clearSortAction.bind(undefined, context),
      handleApplyTagFilter: applyTagFilterAction.bind(undefined, context),
      handleClearFilters: clearFiltersAction.bind(undefined, context),
      handleCollectionChange: collectionChangeAction.bind(undefined, context),
      handleConditionsChange: conditionsChangeAction.bind(undefined, context),
      handleResetView: resetViewAction.bind(undefined, context),
      handleSort: sortAction.bind(undefined, context),
    };
  },
  buildRouteQueryResult = function buildRouteQueryResult(
    location: RouteLocation,
    state: RouteSearchState,
    actions: RouteQueryActions,
  ): AllNotesRouteQuery {
    return {
      ...actions,
      allNotesUrl: makeAllNotesUrl(location),
      conditions: state.conditions,
      locationHash: location.hash,
      rawCollection: state.rawCollection,
      sortDirection: state.sortDirection,
      sortKey: state.sortKey,
    };
  },
  allNotesRouteQueryHelpers = {
    buildRouteQueryResult,
    createRouteQueryActions,
    makeAllNotesUrl,
    resolveRouteSearchState,
  };

export default allNotesRouteQueryHelpers;
