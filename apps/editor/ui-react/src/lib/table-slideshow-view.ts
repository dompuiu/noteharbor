/* oxlint-disable eslint/max-lines -- slideshow view keeps related route/view helpers */
// oxlint-disable eslint/max-lines -- slideshow view keeps related route/view helpers
import tableRouteModule, { type TableRoute } from "./table-route";
import type DomainTypes from "../types/domain";
import noteViewModule from "./note-view";
import tableColumnsModule from "./table-columns";

type SlideshowRoute = TableRoute;

interface SlideshowBase {
  readonly baseNotes: readonly DomainTypes.Note[] | undefined;
  readonly targetIndex: number;
}

interface SlideshowViewOptions {
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly currentRoute: SlideshowRoute;
  readonly loading: boolean;
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly slideshowContextNotes: readonly DomainTypes.Note[] | undefined;
}

interface SlideshowNotesOptions {
  readonly baseNotes: readonly DomainTypes.Note[] | undefined;
  readonly currentRoute: SlideshowRoute;
  readonly loading: boolean;
  readonly targetIndex: number;
}

interface SlideshowViewData {
  readonly isSlideshowRouteActive: boolean;
  readonly slideshowFilterConditions: readonly DomainTypes.FilterCondition[];
  readonly slideshowIndex: number;
  readonly slideshowNotes: readonly DomainTypes.Note[];
}

interface SlideshowView {
  readonly slideshowBaseNotes: readonly DomainTypes.Note[] | undefined;
  readonly slideshowFilterConditions: readonly DomainTypes.FilterCondition[];
  readonly slideshowIndex: number;
  readonly slideshowNotes: readonly DomainTypes.Note[];
  readonly slideshowOpen: boolean;
  readonly slideshowRouteActive: boolean;
}

interface PendingSlideshowLanding {
  readonly removedId: number;
  readonly landingId: number | undefined;
}

interface UseTableSlideshowOptions {
  readonly collectionId: number | undefined;
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly currentRoute: SlideshowRoute;
  readonly focusRestoreNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly loading: boolean;
  readonly navigate: (
    url: string,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly notes: readonly DomainTypes.Note[];
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly pathname: string;
  readonly resetColumnScroll: () => void;
  readonly setActiveNoteId: (noteId: number | undefined) => void;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
}

// The slideshow's route side: the frozen list it walks and the view derived
// From the live rows and the route's own context.
const { conditionsFromRoute, hasSlideshowContext } = tableRouteModule,
  { dataColumns, defaultSortKey, validSortKeys } = tableColumnsModule,
  { applyNoteView } = noteViewModule,
  EMPTY_SLIDESHOW_NOTES: DomainTypes.Note[] = [],
  resolveSlideshowContextSortKey = function resolveSlideshowContextSortKey(
    route: TableRoute,
  ): string {
    if (
      route.slideshowSortKey !== undefined &&
      route.slideshowSortKey.length > 0 &&
      validSortKeys.has(route.slideshowSortKey)
    ) {
      return route.slideshowSortKey;
    }

    return defaultSortKey;
  },
  resolveSlideshowSortDirection = function resolveSlideshowSortDirection(
    route: TableRoute,
  ): DomainTypes.SortDirection {
    if (route.slideshowSortDirection === "desc") {
      return "desc";
    }

    return "asc";
  },
  resolveSlideshowContextParameters =
    function resolveSlideshowContextParameters(currentRoute: TableRoute):
      | {
          readonly conditions: readonly DomainTypes.FilterCondition[];
          readonly sortDirection: DomainTypes.SortDirection;
          readonly sortKey: string;
        }
      | undefined {
      if (
        currentRoute.kind !== "slideshow" ||
        !hasSlideshowContext(currentRoute)
      ) {
        return undefined;
      }
      return {
        conditions: conditionsFromRoute(currentRoute),
        sortDirection: resolveSlideshowSortDirection(currentRoute),
        sortKey: resolveSlideshowContextSortKey(currentRoute),
      };
    },
  resolveSlideshowBaseNotes = function resolveSlideshowBaseNotes(
    currentRoute: SlideshowRoute,
    orderedNotes: readonly DomainTypes.Note[],
    contextNotes: readonly DomainTypes.Note[] | undefined,
  ): readonly DomainTypes.Note[] | undefined {
    if (currentRoute.kind !== "slideshow") {
      return undefined;
    }
    if (hasSlideshowContext(currentRoute)) {
      return contextNotes ?? [];
    }
    return orderedNotes;
  },
  resolveSlideshowCollectionId = function resolveSlideshowCollectionId(
    collectionId: number | undefined,
  ): number | undefined {
    if (Number.isInteger(collectionId)) {
      return collectionId;
    }
    return undefined;
  },
  buildSlideshowContextNotes = function buildSlideshowContextNotes(
    currentRoute: TableRoute,
    notes: readonly DomainTypes.Note[],
  ): readonly DomainTypes.Note[] | undefined {
    const context = resolveSlideshowContextParameters(currentRoute);
    if (!context) {
      return undefined;
    }
    return applyNoteView(notes, {
      conditions: context.conditions,
      searchColumns: dataColumns,
      sortDirection: context.sortDirection,
      sortKey: context.sortKey,
    });
  },
  resolveSlideshowBase = function resolveSlideshowBase(
    currentRoute: SlideshowRoute,
    orderedNotes: readonly DomainTypes.Note[],
    contextNotes: readonly DomainTypes.Note[] | undefined,
  ): SlideshowBase {
    const baseNotes = resolveSlideshowBaseNotes(
      currentRoute,
      orderedNotes,
      contextNotes,
    );
    let targetIndex = -1;

    if (baseNotes && currentRoute.kind === "slideshow") {
      targetIndex = baseNotes.findIndex(
        (note) => note.id === currentRoute.noteId,
      );
    }

    return { baseNotes, targetIndex };
  },
  resolveSlideshowNotes = function resolveSlideshowNotes({
    baseNotes,
    currentRoute,
    loading,
    targetIndex,
  }: SlideshowNotesOptions): readonly DomainTypes.Note[] {
    // The open slideshow walks the live rows in the route's own order, so an
    // Edit updates the note in place and a note that left the collection drops
    // Out without a second copied list to keep in step.
    if (
      !loading &&
      currentRoute.kind === "slideshow" &&
      baseNotes &&
      targetIndex >= 0
    ) {
      return baseNotes;
    }

    return EMPTY_SLIDESHOW_NOTES;
  },
  resolveSlideshowIndex = function resolveSlideshowIndex(
    slideshowNotes: readonly DomainTypes.Note[],
    currentRoute: SlideshowRoute,
  ): number {
    if (currentRoute.kind !== "slideshow") {
      return -1;
    }

    return slideshowNotes.findIndex((note) => note.id === currentRoute.noteId);
  },
  resolveSlideshowFilterConditions = function resolveSlideshowFilterConditions(
    isSlideshowRouteActive: boolean,
    currentRoute: SlideshowRoute,
    conditions: readonly DomainTypes.FilterCondition[],
  ): readonly DomainTypes.FilterCondition[] {
    // The header chip names the filter the walk is actually using: the route's
    // Snapshot, not the live chips the table may have edited behind the room.
    if (isSlideshowRouteActive) {
      return conditionsFromRoute(currentRoute);
    }

    return conditions;
  },
  resolveSlideshowBaseForView = function resolveSlideshowBaseForView(
    options: SlideshowViewOptions,
  ): SlideshowBase {
    return resolveSlideshowBase(
      options.currentRoute,
      options.orderedNotes,
      options.slideshowContextNotes,
    );
  },
  resolveSlideshowNotesForView = function resolveSlideshowNotesForView(
    options: SlideshowViewOptions,
    { baseNotes, targetIndex }: SlideshowBase,
  ): readonly DomainTypes.Note[] {
    return resolveSlideshowNotes({
      baseNotes,
      currentRoute: options.currentRoute,
      loading: options.loading,
      targetIndex,
    });
  },
  resolveSlideshowViewFilters = function resolveSlideshowViewFilters(
    options: SlideshowViewOptions,
    isSlideshowRouteActive: boolean,
  ): readonly DomainTypes.FilterCondition[] {
    return resolveSlideshowFilterConditions(
      isSlideshowRouteActive,
      options.currentRoute,
      options.conditions,
    );
  },
  isSlideshowViewOpen = function isSlideshowViewOpen(
    isSlideshowRouteActive: boolean,
    slideshowNotes: readonly DomainTypes.Note[],
    slideshowIndex: number,
  ): boolean {
    return (
      isSlideshowRouteActive && slideshowNotes.length > 0 && slideshowIndex >= 0
    );
  },
  resolveSlideshowViewData = function resolveSlideshowViewData(
    options: SlideshowViewOptions,
    base: SlideshowBase,
  ): SlideshowViewData {
    const slideshowNotes = resolveSlideshowNotesForView(options, base),
      isSlideshowRouteActive = options.currentRoute.kind === "slideshow";

    return {
      isSlideshowRouteActive,
      slideshowFilterConditions: resolveSlideshowViewFilters(
        options,
        isSlideshowRouteActive,
      ),
      slideshowIndex: resolveSlideshowIndex(
        slideshowNotes,
        options.currentRoute,
      ),
      slideshowNotes,
    };
  },
  buildSlideshowView = function buildSlideshowView(
    options: SlideshowViewOptions,
    base: SlideshowBase,
  ): SlideshowView {
    const data = resolveSlideshowViewData(options, base);
    return {
      slideshowBaseNotes: base.baseNotes,
      slideshowFilterConditions: data.slideshowFilterConditions,
      slideshowIndex: data.slideshowIndex,
      slideshowNotes: data.slideshowNotes,
      slideshowOpen: isSlideshowViewOpen(
        data.isSlideshowRouteActive,
        data.slideshowNotes,
        data.slideshowIndex,
      ),
      slideshowRouteActive: data.isSlideshowRouteActive,
    };
  },
  deriveSlideshowView = function deriveSlideshowView(
    options: SlideshowViewOptions,
  ): SlideshowView {
    return buildSlideshowView(options, resolveSlideshowBaseForView(options));
  },
  tableSlideshowViewModule = {
    buildSlideshowContextNotes,
    deriveSlideshowView,
    resolveSlideshowCollectionId,
    resolveSlideshowContextParameters,
  };

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type { PendingSlideshowLanding, UseTableSlideshowOptions };

export default tableSlideshowViewModule;
