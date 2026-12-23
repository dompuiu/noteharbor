import { type RefObject, useEffect, useEffectEvent, useRef } from "react";
import tableRouteModule, {
  type TableRoute,
  type TableRouteInput,
  type TableSlideshowContext,
} from "./table-route";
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

interface PreviewCursor {
  readonly direction: number;
  readonly nextItemIndex: number;
  readonly nextItems: readonly string[];
  readonly nextNoteIndex: number;
  readonly remainingSteps: number;
}

interface JumpPreviewTarget {
  readonly nextKind: "back" | "front";
  readonly nextNote: DomainTypes.Note | undefined;
}

interface SlideshowSyncContext {
  readonly currentRoute: SlideshowRoute;
  readonly loading: boolean;
  readonly navigateToTableRoute: (
    nextRoute: TableRouteInput,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly notes: readonly DomainTypes.Note[];
  readonly pendingSlideshowLandingRef: LockedReferenceObject<
    PendingSlideshowLanding | undefined
  >;
  readonly slideshowBaseNotes: readonly DomainTypes.Note[] | undefined;
  readonly slideshowRoute: (
    noteId: number | undefined,
    overrides?: Readonly<Partial<TableRoute>>,
  ) => TableRouteInput;
}

interface SlideshowActiveSyncContext {
  readonly currentRoute: SlideshowRoute;
  readonly navigateToTableRoute: (
    nextRoute: TableRouteInput,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly pendingSlideshowLandingRef: LockedReferenceObject<
    PendingSlideshowLanding | undefined
  >;
  readonly slideshowBaseNotes: readonly DomainTypes.Note[] | undefined;
  readonly slideshowRoute: (
    noteId: number | undefined,
    overrides?: Readonly<Partial<TableRoute>>,
  ) => TableRouteInput;
}

// The slideshow's route side: the frozen list it walks, the URL that names the
// Open note and its preview, and the route writes every entry point shares.
const {
    buildTableHash,
    conditionsFromRoute,
    emptyTableRoute,
    hasSlideshowContext,
    previewKinds,
    validPreviewKinds,
  } = tableRouteModule,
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
  resolveNextSlideshowNote = function resolveNextSlideshowNote(
    notes: readonly DomainTypes.Note[],
    currentRoute: SlideshowRoute,
    updater: number | ((currentIndex: number) => number),
  ): DomainTypes.Note | undefined {
    const currentIndexValue = notes.findIndex(
      (note) => note.id === currentRoute.noteId,
    );
    let resolvedIndex = 0;

    if (typeof updater === "function") {
      resolvedIndex = updater(currentIndexValue);
    } else {
      resolvedIndex = updater;
    }

    {
      const boundedIndex =
        ((resolvedIndex % notes.length) + notes.length) % notes.length;
      return notes.at(boundedIndex);
    }
  },
  resolvePreviewDirection = function resolvePreviewDirection(
    offset: number,
  ): number {
    if (offset >= 0) {
      return 1;
    }

    return -1;
  },
  createPreviewCursor = function createPreviewCursor(
    offset: number,
    previewKind: string,
    nextNoteIndex: number,
  ): PreviewCursor {
    const nextItems: string[] = previewKinds.filter((kind) =>
        validPreviewKinds.has(kind),
      ),
      direction = resolvePreviewDirection(offset);
    let nextItemIndex = nextItems.indexOf(previewKind);

    if (nextItemIndex < 0) {
      if (direction > 0) {
        nextItemIndex = -1;
      } else {
        nextItemIndex = nextItems.length;
      }
    }

    return {
      direction,
      nextItemIndex,
      nextItems,
      nextNoteIndex,
      remainingSteps: Math.abs(offset),
    };
  },
  wrapPreviewCursor = function wrapPreviewCursor(
    cursor: PreviewCursor,
    noteCount: number,
  ): void {
    Reflect.set(
      cursor,
      "nextNoteIndex",
      (cursor.nextNoteIndex + cursor.direction + noteCount) % noteCount,
    );
    Reflect.set(cursor, "nextItems", [...previewKinds]);

    if (cursor.direction > 0) {
      Reflect.set(cursor, "nextItemIndex", 0);
    } else {
      Reflect.set(cursor, "nextItemIndex", cursor.nextItems.length - 1);
    }
  },
  advancePreviewCursor = function advancePreviewCursor(
    cursor: PreviewCursor,
    noteCount: number,
  ): void {
    while (cursor.remainingSteps > 0) {
      const candidateIndex = cursor.nextItemIndex + cursor.direction;

      if (candidateIndex >= 0 && candidateIndex < cursor.nextItems.length) {
        Reflect.set(cursor, "nextItemIndex", candidateIndex);
        Reflect.set(cursor, "remainingSteps", cursor.remainingSteps - 1);
        continue;
      }

      wrapPreviewCursor(cursor, noteCount);
      Reflect.set(cursor, "remainingSteps", cursor.remainingSteps - 1);
    }
  },
  jumpPreviewTarget = function jumpPreviewTarget(
    edge: "start" | "end",
    notes: readonly DomainTypes.Note[],
  ): JumpPreviewTarget {
    const isAtStart = edge === "start";
    let nextNoteIndex = 0,
      nextKind: "back" | "front" = "front";

    if (isAtStart) {
      nextNoteIndex = 0;
      nextKind = "front";
    } else {
      nextNoteIndex = notes.length - 1;
      nextKind = "back";
    }

    return { nextKind, nextNote: notes.at(nextNoteIndex) };
  },
  syncCreateSlideshowRoute = function syncCreateSlideshowRoute(
    currentRoute: SlideshowRoute,
    notes: readonly DomainTypes.Note[],
    navigateToTableRoute: SlideshowSyncContext["navigateToTableRoute"],
  ): void {
    const createReferenceId = currentRoute.afterId ?? currentRoute.beforeId;

    if (
      createReferenceId !== undefined &&
      createReferenceId !== 0 &&
      notes.every((note) => note.id !== createReferenceId)
    ) {
      navigateToTableRoute({ kind: "create" }, { replace: true });
    }
  },
  syncEditSlideshowRoute = function syncEditSlideshowRoute(
    currentRoute: SlideshowRoute,
    notes: readonly DomainTypes.Note[],
    navigateToTableRoute: SlideshowSyncContext["navigateToTableRoute"],
  ): void {
    if (notes.every((note) => note.id !== currentRoute.noteId)) {
      navigateToTableRoute(emptyTableRoute(), { replace: true });
    }
  },
  pendingLandingRoute = function pendingLandingRoute(
    pendingLanding: PendingSlideshowLanding,
    slideshowRoute: SlideshowSyncContext["slideshowRoute"],
  ): TableRouteInput {
    if (pendingLanding.landingId == undefined) {
      return emptyTableRoute();
    }

    return slideshowRoute(pendingLanding.landingId);
  },
  resolveMissingSlideshowTarget = function resolveMissingSlideshowTarget({
    currentRoute,
    navigateToTableRoute,
    pendingSlideshowLandingRef,
    slideshowRoute,
  }: SlideshowActiveSyncContext): void {
    const pendingLanding = pendingSlideshowLandingRef.current;

    // A delete that removed this route's note recorded where to land. The
    // Route itself is intentionally still on the removed note for the render
    // This effect runs for, so consume the intent instead of treating the
    // Hand-off as a vanished slide.
    if (pendingLanding && pendingLanding.removedId === currentRoute.noteId) {
      Reflect.set(pendingSlideshowLandingRef, "current", undefined);
      navigateToTableRoute(
        pendingLandingRoute(pendingLanding, slideshowRoute),
        {
          replace: true,
        },
      );
      return;
    }

    navigateToTableRoute(emptyTableRoute(), { replace: true });
  },
  fixInvalidSlideshowPreview = function fixInvalidSlideshowPreview(
    currentRoute: SlideshowRoute,
    navigateToTableRoute: SlideshowSyncContext["navigateToTableRoute"],
  ): void {
    if (
      currentRoute.previewKind !== undefined &&
      currentRoute.previewKind.length > 0 &&
      !validPreviewKinds.has(currentRoute.previewKind)
    ) {
      navigateToTableRoute(
        {
          kind: "slideshow",
          noteId: currentRoute.noteId,
          overlayCreate: currentRoute.overlayCreate,
          overlayEdit: currentRoute.overlayEdit,
          previewKind: undefined,
          slideshowCollectionId: currentRoute.slideshowCollectionId,
          slideshowConditions: currentRoute.slideshowConditions,
          slideshowSortDirection: currentRoute.slideshowSortDirection,
          slideshowSortKey: currentRoute.slideshowSortKey,
        },
        { replace: true },
      );
    }
  },
  syncActiveSlideshowRoute = function syncActiveSlideshowRoute({
    currentRoute,
    navigateToTableRoute,
    pendingSlideshowLandingRef,
    slideshowBaseNotes,
    slideshowRoute,
  }: SlideshowActiveSyncContext): void {
    const targetIndex = slideshowBaseNotes?.findIndex(
      (note) => note.id === currentRoute.noteId,
    );

    if (targetIndex == undefined || targetIndex < 0) {
      resolveMissingSlideshowTarget({
        currentRoute,
        navigateToTableRoute,
        pendingSlideshowLandingRef,
        slideshowBaseNotes,
        slideshowRoute,
      });
      return;
    }

    fixInvalidSlideshowPreview(currentRoute, navigateToTableRoute);
  },
  syncSlideshowRoute = function syncSlideshowRoute({
    currentRoute,
    loading,
    navigateToTableRoute,
    notes,
    pendingSlideshowLandingRef,
    slideshowBaseNotes,
    slideshowRoute,
  }: SlideshowSyncContext): void {
    if (loading || currentRoute.kind === "table") {
      return;
    }

    if (currentRoute.kind === "create") {
      syncCreateSlideshowRoute(currentRoute, notes, navigateToTableRoute);
      return;
    }

    if (currentRoute.kind === "edit") {
      syncEditSlideshowRoute(currentRoute, notes, navigateToTableRoute);
      return;
    }

    syncActiveSlideshowRoute({
      currentRoute,
      navigateToTableRoute,
      pendingSlideshowLandingRef,
      slideshowBaseNotes,
      slideshowRoute,
    });
  },
  useTableSlideshow = function useTableSlideshow({
    collectionId,
    conditions,
    currentRoute,
    focusRestoreNoteIdRef,
    loading,
    navigate,
    notes,
    orderedNotes,
    pathname,
    resetColumnScroll,
    setActiveNoteId,
    sortDirection,
    sortKey,
  }: UseTableSlideshowOptions): {
    changeSlideshowIndex: (
      updater: number | ((currentIndex: number) => number),
    ) => void;
    closePreview: (noteId: number) => void;
    closeSlideshow: () => void;
    jumpPreview: (edge: "start" | "end") => boolean;
    jumpToPreview: (position: number) => void;
    movePreview: (offset: number) => void;
    navigateToTableRoute: (
      nextRoute: TableRouteInput,
      { replace }?: { readonly replace?: boolean },
    ) => void;
    openPreview: (noteId: number, previewKind: string) => void;
    openSlideshow: (startId?: number) => void;
    pendingSlideshowLandingRef: RefObject<PendingSlideshowLanding | undefined>;
    slideshowFilterConditions: readonly DomainTypes.FilterCondition[];
    slideshowIndex: number;
    slideshowNotes: readonly DomainTypes.Note[];
    slideshowOpen: boolean;
    slideshowRoute: (
      noteId: number | undefined,
      overrides?: Readonly<Partial<TableRoute>>,
    ) => TableRouteInput;
    slideshowRouteActive: boolean;
  } {
    // A delete from the Notes editor records the slide it should land on before
    // It removes the note. The route-sync effect is the single place that reacts
    // To a route whose note has left the list, so it consumes this intent and
    // Moves the slideshow on rather than bouncing to the Table.
    const pendingSlideshowLandingReference = useRef<
        PendingSlideshowLanding | undefined
      >(undefined),
      // The note list encoded in a slideshow URL (filter + sort snapshot taken
      // When the slideshow was opened). Recomputed live so a cold-opened tab
      // (new tab, refresh, bookmark) rebuilds the same 1/6-style list instead
      // Of falling back to the unfiltered collection order.
      slideshowContextNotes = buildSlideshowContextNotes(currentRoute, notes),
      {
        slideshowBaseNotes,
        slideshowFilterConditions,
        slideshowIndex,
        slideshowNotes,
        slideshowOpen,
        slideshowRouteActive,
      } = deriveSlideshowView({
        conditions,
        currentRoute,
        loading,
        orderedNotes,
        slideshowContextNotes,
      }),
      navigateToTableRoute = function navigateToTableRoute(
        nextRoute: TableRouteInput,
        { replace = false }: { readonly replace?: boolean } = {},
      ): void {
        const nextHash = buildTableHash(nextRoute),
          nextUrl = `${pathname}${nextHash}`;
        navigate(nextUrl, { replace });
      },
      slideshowRouteContext =
        function slideshowRouteContext(): TableSlideshowContext {
          if (
            currentRoute.kind === "slideshow" &&
            hasSlideshowContext(currentRoute)
          ) {
            return {
              slideshowCollectionId: currentRoute.slideshowCollectionId,
              slideshowConditions: currentRoute.slideshowConditions,
              slideshowSortDirection: currentRoute.slideshowSortDirection,
              slideshowSortKey: currentRoute.slideshowSortKey,
            };
          }

          const slideshowCollectionIdValue =
            resolveSlideshowCollectionId(collectionId);
          return {
            slideshowCollectionId: slideshowCollectionIdValue,
            slideshowConditions: conditions,
            slideshowSortDirection: sortDirection,
            slideshowSortKey: sortKey,
          };
        },
      slideshowRoute = function slideshowRoute(
        noteId: number | undefined,
        overrides: Readonly<Partial<TableRoute>> = {},
      ): TableRouteInput {
        return {
          kind: "slideshow",
          noteId,
          overlayCreate: false,
          overlayEdit: false,
          previewKind: undefined,
          ...slideshowRouteContext(),
          ...overrides,
        };
      },
      openSlideshow = function openSlideshow(startId?: number): void {
        setActiveNoteId(undefined);
        const noteId = startId ?? undefined;

        if (noteId === undefined || noteId === 0) {
          return;
        }

        navigateToTableRoute(slideshowRoute(noteId));
      },
      closeSlideshow = function closeSlideshow(): void {
        Reflect.set(focusRestoreNoteIdRef, "current", currentRoute.noteId);
        setActiveNoteId(currentRoute.noteId);
        resetColumnScroll();
        navigateToTableRoute(emptyTableRoute(), { replace: true });
      },
      changeSlideshowIndex = function changeSlideshowIndex(
        updater: number | ((currentIndex: number) => number),
      ): void {
        if (slideshowNotes.length === 0 || !slideshowRouteActive) {
          return;
        }

        const nextNote = resolveNextSlideshowNote(
          slideshowNotes,
          currentRoute,
          updater,
        );

        if (!nextNote) {
          return;
        }

        navigateToTableRoute(slideshowRoute(nextNote.id));
      },
      openPreview = function openPreview(
        noteId: number,
        previewKind: string,
      ): void {
        if (!validPreviewKinds.has(previewKind)) {
          return;
        }

        navigateToTableRoute(slideshowRoute(noteId, { previewKind }));
      },
      closePreview = function closePreview(noteId: number): void {
        navigateToTableRoute(slideshowRoute(noteId), { replace: true });
      },
      movePreview = function movePreview(offset: number): void {
        if (
          !slideshowRouteActive ||
          slideshowNotes.length === 0 ||
          currentRoute.previewKind === undefined ||
          currentRoute.previewKind.length === 0
        ) {
          return;
        }

        const nextNoteIndex = slideshowNotes.findIndex(
          (note) => note.id === currentRoute.noteId,
        );

        if (nextNoteIndex === -1) {
          return;
        }

        {
          const cursor = createPreviewCursor(
            offset,
            currentRoute.previewKind,
            nextNoteIndex,
          );
          advancePreviewCursor(cursor, slideshowNotes.length);
          navigateToTableRoute(
            slideshowRoute(slideshowNotes[cursor.nextNoteIndex].id, {
              previewKind: cursor.nextItems[cursor.nextItemIndex],
            }),
          );
        }
      },
      jumpToPreview = function jumpToPreview(position: number): void {
        if (
          !slideshowRouteActive ||
          slideshowNotes.length === 0 ||
          currentRoute.previewKind === undefined ||
          currentRoute.previewKind.length === 0
        ) {
          return;
        }

        const kinds = previewKinds.filter((kind) =>
            validPreviewKinds.has(kind),
          ),
          perNote = kinds.length;

        if (!perNote) {
          return;
        }

        {
          const target = Math.min(
              Math.max(position, 1),
              slideshowNotes.length * perNote,
            ),
            nextNoteIndex = Math.floor((target - 1) / perNote),
            nextNote = slideshowNotes.at(nextNoteIndex);

          if (!nextNote) {
            return;
          }

          navigateToTableRoute(
            slideshowRoute(nextNote.id, {
              previewKind: kinds[(target - 1) % perNote],
            }),
          );
        }
      },
      doesJumpPreview = function doesJumpPreview(
        edge: "start" | "end",
      ): boolean {
        if (
          !slideshowRouteActive ||
          slideshowNotes.length === 0 ||
          currentRoute.previewKind === undefined ||
          currentRoute.previewKind.length === 0
        ) {
          return false;
        }

        const { nextKind, nextNote } = jumpPreviewTarget(edge, slideshowNotes);

        if (
          !nextNote ||
          (nextNote.id === currentRoute.noteId &&
            nextKind === currentRoute.previewKind)
        ) {
          return false;
        }

        navigateToTableRoute(
          slideshowRoute(nextNote.id, { previewKind: nextKind }),
        );

        return true;
      };

    // Keep the route and the slideshow list in step: a route naming a note the
    // List no longer holds goes back to the table. The list itself is derived
    // Above from the live rows and the route's own context.
    {
      const syncSlideshowNavigation = useEffectEvent(() => {
        syncSlideshowRoute({
          currentRoute,
          loading,
          navigateToTableRoute,
          notes,
          pendingSlideshowLandingRef: pendingSlideshowLandingReference,
          slideshowBaseNotes,
          slideshowRoute,
        });
      });

      useEffect(() => {
        syncSlideshowNavigation();
      }, [
        collectionId,
        currentRoute,
        loading,
        notes,
        orderedNotes,
        slideshowContextNotes,
      ]);
    }

    return {
      changeSlideshowIndex,
      closePreview,
      closeSlideshow,
      jumpPreview: doesJumpPreview,
      jumpToPreview,
      movePreview,
      navigateToTableRoute,
      openPreview,
      openSlideshow,
      pendingSlideshowLandingRef: pendingSlideshowLandingReference,
      slideshowFilterConditions,
      slideshowIndex,
      slideshowNotes,
      slideshowOpen,
      slideshowRoute,
      slideshowRouteActive,
    };
  };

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

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { PendingSlideshowLanding };

export default useTableSlideshow;
