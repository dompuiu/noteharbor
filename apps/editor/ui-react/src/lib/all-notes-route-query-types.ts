import type DomainTypes from "../types/domain";

interface SavedSort {
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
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
  readonly handleConditionsChange: (updater: FilterConditionsUpdater) => void;
  readonly handleResetView: () => void;
  readonly handleSort: (key: string) => void;
  readonly locationHash: string;
  readonly rawCollection: number;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
}

type FilterConditionsUpdater =
  | readonly DomainTypes.FilterCondition[]
  | ((
      current: readonly DomainTypes.FilterCondition[],
    ) => readonly DomainTypes.FilterCondition[]);

interface SearchParametersReader {
  readonly get: (name: string) => string | null;
  readonly has: (name: string) => boolean;
}

type SearchParametersSetter = (
  nextInit: (current: Readonly<URLSearchParams>) => URLSearchParams,
  options?: { readonly replace?: boolean },
) => void;

type SearchParametersUpdater = (
  current: Readonly<URLSearchParams>,
) => URLSearchParams;

interface RouteSearchState {
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly rawCollection: number;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
}

interface RouteQuerySearch {
  readonly searchParameters: SearchParametersReader;
  readonly setSearchParameters: SearchParametersSetter;
}

interface RouteQueryContext {
  readonly options: AllNotesRouteQueryOptions;
  readonly search: RouteQuerySearch;
  readonly state: RouteSearchState;
}

interface RouteQueryActions {
  readonly clearSortParam: () => void;
  readonly handleApplyTagFilter: (
    tagName: string,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly handleClearFilters: () => void;
  readonly handleCollectionChange: (value: string) => void;
  readonly handleConditionsChange: (updater: FilterConditionsUpdater) => void;
  readonly handleResetView: () => void;
  readonly handleSort: (key: string) => void;
}

interface RouteLocation {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
}

export default interface AllNotesRouteQueryTypes {
  readonly AllNotesRouteQuery: AllNotesRouteQuery;
  readonly AllNotesRouteQueryOptions: AllNotesRouteQueryOptions;
  readonly FilterConditionsUpdater: FilterConditionsUpdater;
  readonly RouteLocation: RouteLocation;
  readonly RouteQueryActions: RouteQueryActions;
  readonly RouteQueryContext: RouteQueryContext;
  readonly RouteQuerySearch: RouteQuerySearch;
  readonly RouteSearchState: RouteSearchState;
  readonly SavedSort: SavedSort;
  readonly SearchParametersReader: SearchParametersReader;
  readonly SearchParametersSetter: SearchParametersSetter;
  readonly SearchParametersUpdater: SearchParametersUpdater;
}
