import { useLocation, useSearchParams } from "react-router-dom";
import type AllNotesRouteQueryTypes from "./all-notes-route-query-types";
import allNotesRouteQueryHelpers from "./all-notes-route-query-helpers";

type AllNotesRouteQuery = AllNotesRouteQueryTypes["AllNotesRouteQuery"];
type AllNotesRouteQueryOptions =
  AllNotesRouteQueryTypes["AllNotesRouteQueryOptions"];

const {
    buildRouteQueryResult,
    createRouteQueryActions,
    resolveRouteSearchState,
  } = allNotesRouteQueryHelpers,
  useAllNotesRouteQuery = function useAllNotesRouteQuery(
    options: AllNotesRouteQueryOptions,
  ): AllNotesRouteQuery {
    const location = useLocation(),
      [searchParameters, setSearchParameters] = useSearchParams(),
      state = resolveRouteSearchState(options, searchParameters),
      actions = createRouteQueryActions(
        options,
        { searchParameters, setSearchParameters },
        state,
      );

    return buildRouteQueryResult(location, state, actions);
  };

export default useAllNotesRouteQuery;
