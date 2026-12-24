import type DomainTypes from "../types/domain";
import useAllNotesRouteQuery from "./use-all-notes-route-query";
import useAllNotesRouteSlideshow from "./use-all-notes-route-slideshow";

interface SavedSort {
  readonly sortKey: string | undefined;
  readonly sortDirection: DomainTypes.SortDirection;
}

interface UseAllNotesRouteOptions {
  readonly previewKinds: readonly string[];
  readonly savedSort: SavedSort;
  readonly setSavedSort: (sort: SavedSort) => void;
}

type AllNotesRouteQuery = ReturnType<typeof useAllNotesRouteQuery>;
type AllNotesRouteSlideshow = ReturnType<typeof useAllNotesRouteSlideshow>;
type RouteQueryResult = Pick<
  AllNotesRouteResult,
  Exclude<keyof AllNotesRouteResult, keyof AllNotesRouteSlideshow>
>;
type SlideshowResult = Pick<AllNotesRouteResult, keyof AllNotesRouteSlideshow>;

interface AllNotesRouteResult {
  readonly clearSortParam: () => void;
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly handleApplyTagFilter: (
    tagName: string,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly handleChangeSlideshowIndex: (
    updater: number | ((current: number) => number),
    visibleNotes: readonly { readonly id: number }[],
  ) => void;
  readonly handleClearFilters: () => void;
  readonly handleClosePreview: (noteId: number) => void;
  readonly handleCloseSlideshow: () => void;
  readonly handleCollectionChange: (value: string) => void;
  readonly handleConditionsChange: (
    updater:
      | readonly DomainTypes.FilterCondition[]
      | ((
          current: readonly DomainTypes.FilterCondition[],
        ) => readonly DomainTypes.FilterCondition[]),
  ) => void;
  readonly handleOpenPreview: (noteId: number, kind: string) => void;
  readonly handleResetView: () => void;
  readonly handleSort: (key: string) => void;
  readonly jumpPreview: (
    edge: "start" | "end",
    visibleNotes: readonly { readonly id: number }[],
  ) => boolean;
  readonly jumpToPreview: (
    position: number,
    visibleNotes: readonly { readonly id: number }[],
  ) => void;
  readonly movePreview: (
    offset: number,
    visibleNotes: readonly { readonly id: number }[],
  ) => void;
  readonly openSlideshow: (noteId: number) => void;
  readonly previewKind: string | undefined;
  readonly rawCollection: number;
  readonly slideshowActive: boolean;
  readonly slideshowNoteId: number | undefined;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
}

// The All notes screen's URL: the filter chips, the collection scope, the sort
// And the slideshow hash. Every control writes here and the view is read back
// From it, so a reload or a shared link opens the same screen.
const routeQueryResult = function routeQueryResult(
    route: AllNotesRouteQuery,
  ): RouteQueryResult {
    return {
      clearSortParam: route.clearSortParam,
      conditions: route.conditions,
      handleApplyTagFilter: route.handleApplyTagFilter,
      handleClearFilters: route.handleClearFilters,
      handleCollectionChange: route.handleCollectionChange,
      handleConditionsChange: route.handleConditionsChange,
      handleResetView: route.handleResetView,
      handleSort: route.handleSort,
      rawCollection: route.rawCollection,
      sortDirection: route.sortDirection,
      sortKey: route.sortKey,
    };
  },
  slideshowResult = function slideshowResult(
    slideshow: AllNotesRouteSlideshow,
  ): SlideshowResult {
    return {
      handleChangeSlideshowIndex: slideshow.handleChangeSlideshowIndex,
      handleClosePreview: slideshow.handleClosePreview,
      handleCloseSlideshow: slideshow.handleCloseSlideshow,
      handleOpenPreview: slideshow.handleOpenPreview,
      jumpPreview: slideshow.jumpPreview,
      jumpToPreview: slideshow.jumpToPreview,
      movePreview: slideshow.movePreview,
      openSlideshow: slideshow.openSlideshow,
      previewKind: slideshow.previewKind,
      slideshowActive: slideshow.slideshowActive,
      slideshowNoteId: slideshow.slideshowNoteId,
    };
  },
  useAllNotesRoute = function useAllNotesRoute({
    previewKinds,
    savedSort,
    setSavedSort,
  }: UseAllNotesRouteOptions): AllNotesRouteResult {
    const route = useAllNotesRouteQuery({ savedSort, setSavedSort }),
      slideshow = useAllNotesRouteSlideshow({
        allNotesUrl: route.allNotesUrl,
        hash: route.locationHash,
        previewKinds,
      });

    return {
      ...routeQueryResult(route),
      ...slideshowResult(slideshow),
    };
  };

export default useAllNotesRoute;
