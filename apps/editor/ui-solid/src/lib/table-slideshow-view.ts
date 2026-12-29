/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function -- slideshow view keeps related route/view helpers */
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
  resolveSlideshowContextSortKeySolid =
    function resolveSlideshowContextSortKeySolid(
      routeSolid: TableRoute,
    ): string {
      if (
        routeSolid.slideshowSortKey !== undefined &&
        routeSolid.slideshowSortKey.length > 0 &&
        validSortKeys.has(routeSolid.slideshowSortKey)
      ) {
        return routeSolid.slideshowSortKey;
      }

      return defaultSortKey;
    },
  resolveSlideshowSortDirectionSolid =
    function resolveSlideshowSortDirectionSolid(
      routeSolid: TableRoute,
    ): DomainTypes.SortDirection {
      if (routeSolid.slideshowSortDirection === "desc") {
        return "desc";
      }

      return "asc";
    },
  resolveSlideshowContextParametersSolid =
    function resolveSlideshowContextParametersSolid(currentRoute: TableRoute):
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
        sortDirection: resolveSlideshowSortDirectionSolid(currentRoute),
        sortKey: resolveSlideshowContextSortKeySolid(currentRoute),
      };
    },
  resolveSlideshowBaseNotesSolid = function resolveSlideshowBaseNotesSolid(
    currentRoute: SlideshowRoute,
    orderedNotesSolid: readonly DomainTypes.Note[],
    contextNotesSolid: readonly DomainTypes.Note[] | undefined,
  ): readonly DomainTypes.Note[] | undefined {
    if (currentRoute.kind !== "slideshow") {
      return undefined;
    }
    if (hasSlideshowContext(currentRoute)) {
      return contextNotesSolid ?? [];
    }
    return orderedNotesSolid;
  },
  resolveSlideshowCollectionIdSolid =
    function resolveSlideshowCollectionIdSolid(
      collectionIdSolid: number | undefined,
    ): number | undefined {
      if (Number.isInteger(collectionIdSolid)) {
        return collectionIdSolid;
      }
      return undefined;
    },
  buildSlideshowContextNotesSolid = function buildSlideshowContextNotesSolid(
    currentRoute: TableRoute,
    notesSolid: readonly DomainTypes.Note[],
  ): readonly DomainTypes.Note[] | undefined {
    const contextSolid = resolveSlideshowContextParametersSolid(currentRoute);
    if (!contextSolid) {
      return undefined;
    }
    return applyNoteView(notesSolid, {
      conditions: contextSolid.conditions,
      searchColumns: dataColumns,
      sortDirection: contextSolid.sortDirection,
      sortKey: contextSolid.sortKey,
    });
  },
  resolveSlideshowBaseSolid = function resolveSlideshowBaseSolid(
    currentRoute: SlideshowRoute,
    orderedNotesSolid: readonly DomainTypes.Note[],
    contextNotesSolid: readonly DomainTypes.Note[] | undefined,
  ): SlideshowBase {
    const baseNotes = resolveSlideshowBaseNotesSolid(
      currentRoute,
      orderedNotesSolid,
      contextNotesSolid,
    );
    let targetIndex = -1;

    if (baseNotes && currentRoute.kind === "slideshow") {
      targetIndex = baseNotes.findIndex(
        (noteSolid) => noteSolid.id === currentRoute.noteId,
      );
    }

    return { baseNotes, targetIndex };
  },
  resolveSlideshowNotesSolid = function resolveSlideshowNotesSolid({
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
  resolveSlideshowIndexSolid = function resolveSlideshowIndexSolid(
    slideshowNotesSolid: readonly DomainTypes.Note[],
    currentRoute: SlideshowRoute,
  ): number {
    if (currentRoute.kind !== "slideshow") {
      return -1;
    }

    return slideshowNotesSolid.findIndex(
      (noteSolid) => noteSolid.id === currentRoute.noteId,
    );
  },
  resolveSlideshowFilterConditionsSolid =
    function resolveSlideshowFilterConditionsSolid(
      isSlideshowRouteActiveSolid: boolean,
      currentRoute: SlideshowRoute,
      conditionsSolid: readonly DomainTypes.FilterCondition[],
    ): readonly DomainTypes.FilterCondition[] {
      // The header chip names the filter the walk is actually using: the route's
      // Snapshot, not the live chips the table may have edited behind the room.
      if (isSlideshowRouteActiveSolid) {
        return conditionsFromRoute(currentRoute);
      }

      return conditionsSolid;
    },
  resolveSlideshowBaseForViewSolid = function resolveSlideshowBaseForViewSolid(
    optionsSolid: SlideshowViewOptions,
  ): SlideshowBase {
    return resolveSlideshowBaseSolid(
      optionsSolid.currentRoute,
      optionsSolid.orderedNotes,
      optionsSolid.slideshowContextNotes,
    );
  },
  resolveSlideshowNotesForViewSolid =
    function resolveSlideshowNotesForViewSolid(
      optionsSolid: SlideshowViewOptions,
      { baseNotes, targetIndex }: SlideshowBase,
    ): readonly DomainTypes.Note[] {
      return resolveSlideshowNotesSolid({
        baseNotes,
        currentRoute: optionsSolid.currentRoute,
        loading: optionsSolid.loading,
        targetIndex,
      });
    },
  resolveSlideshowViewFiltersSolid = function resolveSlideshowViewFiltersSolid(
    optionsSolid: SlideshowViewOptions,
    isSlideshowRouteActiveSolid: boolean,
  ): readonly DomainTypes.FilterCondition[] {
    return resolveSlideshowFilterConditionsSolid(
      isSlideshowRouteActiveSolid,
      optionsSolid.currentRoute,
      optionsSolid.conditions,
    );
  },
  isSlideshowViewOpenSolid = function isSlideshowViewOpenSolid(
    isSlideshowRouteActiveSolid: boolean,
    slideshowNotesSolid: readonly DomainTypes.Note[],
    slideshowIndexSolid: number,
  ): boolean {
    return (
      isSlideshowRouteActiveSolid &&
      slideshowNotesSolid.length > 0 &&
      slideshowIndexSolid >= 0
    );
  },
  resolveSlideshowViewDataSolid = function resolveSlideshowViewDataSolid(
    optionsSolid: SlideshowViewOptions,
    baseSolid: SlideshowBase,
  ): SlideshowViewData {
    const slideshowNotesSolid = resolveSlideshowNotesForViewSolid(
        optionsSolid,
        baseSolid,
      ),
      isSlideshowRouteActiveSolid =
        optionsSolid.currentRoute.kind === "slideshow";

    return {
      isSlideshowRouteActive: isSlideshowRouteActiveSolid,
      slideshowFilterConditions: resolveSlideshowViewFiltersSolid(
        optionsSolid,
        isSlideshowRouteActiveSolid,
      ),
      slideshowIndex: resolveSlideshowIndexSolid(
        slideshowNotesSolid,
        optionsSolid.currentRoute,
      ),
      slideshowNotes: slideshowNotesSolid,
    };
  },
  buildSlideshowViewSolid = function buildSlideshowViewSolid(
    optionsSolid: SlideshowViewOptions,
    baseSolid: SlideshowBase,
  ): SlideshowView {
    const dataSolid = resolveSlideshowViewDataSolid(optionsSolid, baseSolid);
    return {
      slideshowBaseNotes: baseSolid.baseNotes,
      slideshowFilterConditions: dataSolid.slideshowFilterConditions,
      slideshowIndex: dataSolid.slideshowIndex,
      slideshowNotes: dataSolid.slideshowNotes,
      slideshowOpen: isSlideshowViewOpenSolid(
        dataSolid.isSlideshowRouteActive,
        dataSolid.slideshowNotes,
        dataSolid.slideshowIndex,
      ),
      slideshowRouteActive: dataSolid.isSlideshowRouteActive,
    };
  },
  deriveSlideshowViewSolid = function deriveSlideshowViewSolid(
    optionsSolid: SlideshowViewOptions,
  ): SlideshowView {
    return buildSlideshowViewSolid(
      optionsSolid,
      resolveSlideshowBaseForViewSolid(optionsSolid),
    );
  },
  tableSlideshowViewModuleSolid = {
    buildSlideshowContextNotes: buildSlideshowContextNotesSolid,
    deriveSlideshowView: deriveSlideshowViewSolid,
    resolveSlideshowCollectionId: resolveSlideshowCollectionIdSolid,
    resolveSlideshowContextParameters: resolveSlideshowContextParametersSolid,
  };

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type { PendingSlideshowLanding, UseTableSlideshowOptions };

export default tableSlideshowViewModuleSolid;
