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
    if (
      currentRoute.kind !== "slideshow" ||
      !hasSlideshowContext(currentRoute)
    ) {
      return undefined;
    }

    const contextConditions = conditionsFromRoute(currentRoute),
      contextSortKey = resolveSlideshowContextSortKey(currentRoute),
      contextSortDirection = resolveSlideshowSortDirection(currentRoute);

    return applyNoteView(notes, {
      conditions: contextConditions,
      searchColumns: dataColumns,
      sortDirection: contextSortDirection,
      sortKey: contextSortKey,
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
  deriveSlideshowView = function deriveSlideshowView({
    conditions,
    currentRoute,
    loading,
    orderedNotes,
    slideshowContextNotes,
  }: SlideshowViewOptions): {
    slideshowBaseNotes: readonly DomainTypes.Note[] | undefined;
    slideshowFilterConditions: readonly DomainTypes.FilterCondition[];
    slideshowIndex: number;
    slideshowNotes: readonly DomainTypes.Note[];
    slideshowOpen: boolean;
    slideshowRouteActive: boolean;
  } {
    const { baseNotes, targetIndex } = resolveSlideshowBase(
        currentRoute,
        orderedNotes,
        slideshowContextNotes,
      ),
      slideshowNotes = resolveSlideshowNotes({
        baseNotes,
        currentRoute,
        loading,
        targetIndex,
      }),
      isSlideshowRouteActive = currentRoute.kind === "slideshow",
      slideshowIndex = resolveSlideshowIndex(slideshowNotes, currentRoute),
      slideshowFilterConditions = resolveSlideshowFilterConditions(
        isSlideshowRouteActive,
        currentRoute,
        conditions,
      ),
      // The room only exists once both the route and its frozen list have
      // Landed. Everything that hides the page behind it keys off the same
      // Condition, so a cold link or a list still settling can never leave a
      // Dead, inert screen.
      isSlideshowOpen =
        isSlideshowRouteActive &&
        slideshowNotes.length > 0 &&
        slideshowIndex >= 0;

    return {
      slideshowBaseNotes: baseNotes,
      slideshowFilterConditions,
      slideshowIndex,
      slideshowNotes,
      slideshowOpen: isSlideshowOpen,
      slideshowRouteActive: isSlideshowRouteActive,
    };
  },
  tableSlideshowViewModule = {
    buildSlideshowContextNotes,
    deriveSlideshowView,
    resolveSlideshowCollectionId,
  };

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type { PendingSlideshowLanding, UseTableSlideshowOptions };

export default tableSlideshowViewModule;
