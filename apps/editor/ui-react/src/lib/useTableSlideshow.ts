import type { FilterCondition, Note, SortDirection } from "../types/domain";
import type {
  TableRoute,
  TableRouteInput,
  TableSlideshowContext,
} from "./tableRoute";
import {
  buildTableHash,
  conditionsFromRoute,
  emptyTableRoute,
  hasSlideshowContext,
  previewKinds,
  validPreviewKinds,
} from "./tableRoute";
import { dataColumns, defaultSortKey, validSortKeys } from "./tableColumns";
import { useEffect, useEffectEvent, useMemo, useRef } from "react";
import type { RefObject } from "react";
import { applyNoteView } from "./noteView";

type SlideshowRoute = TableRoute;

let EMPTY_SLIDESHOW_NOTES: Note[] = [];

// The slideshow's route side: the frozen list it walks, the URL that names the
// Open note and its preview, and the route writes every entry point shares.
export const useTableSlideshow = function useTableSlideshow({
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
}: UseTableSlideshowOptions) {
  // A delete from the Notes editor records the slide it should land on before
  // It removes the note. The route-sync effect is the single place that reacts
  // To a route whose note has left the list, so it consumes this intent and
  // Moves the slideshow on rather than bouncing to the Table.
  const pendingSlideshowLandingRef = useRef<
      PendingSlideshowLanding | undefined
    >(undefined),
    // The note list encoded in a slideshow URL (filter + sort snapshot taken
    // When the slideshow was opened). Recomputed live so a cold-opened tab
    // (new tab, refresh, bookmark) rebuilds the same 1/6-style list instead
    // Of falling back to the unfiltered collection order.
    slideshowContextNotes = useMemo(() => {
      if (currentRoute.kind !== "slideshow") {
        return undefined;
      }

      if (!hasSlideshowContext(currentRoute)) {
        return undefined;
      }

      const contextConditions = conditionsFromRoute(currentRoute);
      let contextSortKey, contextSortDirection: SortDirection;
      if (
        currentRoute.slideshowSortKey &&
        validSortKeys.has(currentRoute.slideshowSortKey)
      ) {
        contextSortKey = currentRoute.slideshowSortKey;
      } else {
        contextSortKey = defaultSortKey;
      }

      if (currentRoute.slideshowSortDirection === "desc") {
        contextSortDirection = "desc";
      } else {
        contextSortDirection = "asc";
      }

      return applyNoteView(notes, {
        conditions: contextConditions,
        searchColumns: dataColumns,
        sortDirection: contextSortDirection,
        sortKey: contextSortKey,
      });
    }, [currentRoute, notes]);
  let slideshowBaseNotes,
    slideshowBaseTargetIndex,
    slideshowNotes,
    slideshowRouteActive,
    slideshowIndex,
    slideshowFilterConditions,
    slideshowOpen,
    navigateToTableRoute,
    slideshowRouteContext,
    slideshowRoute,
    openSlideshow,
    closeSlideshow,
    changeSlideshowIndex,
    openPreview,
    closePreview,
    movePreview,
    jumpToPreview,
    jumpPreview;
  if (currentRoute.kind === "slideshow") {
    if (hasSlideshowContext(currentRoute)) {
      slideshowBaseNotes = slideshowContextNotes ?? [];
    } else {
      slideshowBaseNotes = orderedNotes;
    }
  } else {
    slideshowBaseNotes = undefined;
  }

  if (slideshowBaseNotes && currentRoute.kind === "slideshow") {
    slideshowBaseTargetIndex = slideshowBaseNotes.findIndex(
      (note) => note.id === currentRoute.noteId,
    );
  } else {
    slideshowBaseTargetIndex = -1;
  }

  // The open slideshow walks the live rows in the route's own order, so an
  // Edit updates the note in place and a note that left the collection drops
  // Out without a second copied list to keep in step.
  if (
    !loading &&
    currentRoute.kind === "slideshow" &&
    slideshowBaseNotes &&
    slideshowBaseTargetIndex >= 0
  ) {
    slideshowNotes = slideshowBaseNotes;
  } else {
    slideshowNotes = EMPTY_SLIDESHOW_NOTES;
  }

  slideshowRouteActive = currentRoute.kind === "slideshow";
  if (slideshowRouteActive) {
    slideshowIndex = slideshowNotes.findIndex(
      (note) => note.id === currentRoute.noteId,
    );
  } else {
    slideshowIndex = -1;
  }

  // The header chip names the filter the walk is actually using: the route's
  // Snapshot, not the live chips the table may have edited behind the room.
  if (slideshowRouteActive) {
    slideshowFilterConditions = conditionsFromRoute(currentRoute);
  } else {
    slideshowFilterConditions = conditions;
  }

  // The room only exists once both the route and its frozen list have landed.
  // Everything that hides the page behind it keys off the same condition, so a
  // Cold link or a list still settling can never leave a dead, inert screen.
  slideshowOpen =
    slideshowRouteActive && slideshowNotes.length > 0 && slideshowIndex >= 0;

  navigateToTableRoute = function navigateToTableRoute(
    nextRoute: TableRouteInput,
    { replace = false }: { replace?: boolean } = {},
  ) {
    const nextHash = buildTableHash(nextRoute),
      nextUrl = `${pathname}${nextHash}`;
    navigate(nextUrl, { replace });
  };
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

      let slideshowCollectionIdValue;
      if (Number.isInteger(collectionId)) {
        slideshowCollectionIdValue = collectionId;
      } else {
        slideshowCollectionIdValue = undefined;
      }
      return {
        slideshowCollectionId: slideshowCollectionIdValue,
        slideshowConditions: conditions,
        slideshowSortDirection: sortDirection,
        slideshowSortKey: sortKey,
      };
    };
  slideshowRoute = function slideshowRoute(
    noteId: number | undefined,
    overrides: Partial<TableRoute> = {},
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
  };
  openSlideshow = function openSlideshow(startId?: number) {
    setActiveNoteId(undefined);
    const noteId = startId ?? undefined;

    if (!noteId) {
      return;
    }

    navigateToTableRoute(slideshowRoute(noteId));
  };
  closeSlideshow = function closeSlideshow() {
    focusRestoreNoteIdRef.current = currentRoute.noteId;
    setActiveNoteId(currentRoute.noteId);
    resetColumnScroll();
    navigateToTableRoute(emptyTableRoute(), { replace: true });
  };
  changeSlideshowIndex = function changeSlideshowIndex(
    updater: number | ((currentIndex: number) => number),
  ) {
    if (slideshowNotes.length === 0 || !slideshowRouteActive) {
      return;
    }

    const currentIndexValue = slideshowNotes.findIndex(
      (note) => note.id === currentRoute.noteId,
    );
    let resolvedIndex, boundedIndex, nextNote;
    if (typeof updater === "function") {
      resolvedIndex = updater(currentIndexValue);
    } else {
      resolvedIndex = updater;
    }

    boundedIndex =
      ((resolvedIndex % slideshowNotes.length) + slideshowNotes.length) %
      slideshowNotes.length;
    nextNote = slideshowNotes.at(boundedIndex);

    if (!nextNote) {
      return;
    }

    navigateToTableRoute(slideshowRoute(nextNote.id));
  };
  openPreview = function openPreview(noteId: number, previewKind: string) {
    if (!validPreviewKinds.has(previewKind)) {
      return;
    }

    navigateToTableRoute(slideshowRoute(noteId, { previewKind }));
  };
  closePreview = function closePreview(noteId: number) {
    navigateToTableRoute(slideshowRoute(noteId), { replace: true });
  };
  movePreview = function movePreview(offset: number) {
    if (
      !slideshowRouteActive ||
      slideshowNotes.length === 0 ||
      !currentRoute.previewKind
    ) {
      return;
    }

    let direction, nextNoteIndex;
    if (offset >= 0) {
      direction = 1;
    } else {
      direction = -1;
    }

    nextNoteIndex = slideshowNotes.findIndex(
      (note) => note.id === currentRoute.noteId,
    );

    if (nextNoteIndex < 0) {
      return;
    }

    {
      let nextItems: string[] = previewKinds.filter((kind) =>
          validPreviewKinds.has(kind),
        ),
        nextItemIndex = nextItems.indexOf(currentRoute.previewKind);

      if (nextItemIndex < 0) {
        if (direction > 0) {
          nextItemIndex = -1;
        } else {
          nextItemIndex = nextItems.length;
        }
      }

      {
        let remainingSteps = Math.abs(offset);

        while (remainingSteps > 0) {
          const candidateIndex = nextItemIndex + direction;

          if (candidateIndex >= 0 && candidateIndex < nextItems.length) {
            nextItemIndex = candidateIndex;
            remainingSteps -= 1;
            continue;
          }

          nextNoteIndex =
            (nextNoteIndex + direction + slideshowNotes.length) %
            slideshowNotes.length;
          nextItems = [...previewKinds];
          if (direction > 0) {
            nextItemIndex = 0;
          } else {
            nextItemIndex = nextItems.length - 1;
          }

          remainingSteps -= 1;
        }
      }

      navigateToTableRoute(
        slideshowRoute(slideshowNotes[nextNoteIndex].id, {
          previewKind: nextItems[nextItemIndex],
        }),
      );
    }
  };
  jumpToPreview = function jumpToPreview(position: number) {
    if (
      !slideshowRouteActive ||
      slideshowNotes.length === 0 ||
      !currentRoute.previewKind
    ) {
      return;
    }

    const kinds = previewKinds.filter((kind) => validPreviewKinds.has(kind)),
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
        nextItemIndex = (target - 1) % perNote,
        nextNote = slideshowNotes.at(nextNoteIndex);

      if (!nextNote) {
        return;
      }

      navigateToTableRoute(
        slideshowRoute(nextNote.id, {
          previewKind: kinds[nextItemIndex],
        }),
      );
    }
  };
  jumpPreview = function jumpPreview(edge: "start" | "end"): boolean {
    if (
      !slideshowRouteActive ||
      slideshowNotes.length === 0 ||
      !currentRoute.previewKind
    ) {
      return false;
    }

    const atStart = edge === "start";
    let nextNoteIndex, nextKind, nextNote;
    if (atStart) {
      nextNoteIndex = 0;
    } else {
      nextNoteIndex = slideshowNotes.length - 1;
    }

    if (atStart) {
      nextKind = "front";
    } else {
      nextKind = "back";
    }

    nextNote = slideshowNotes.at(nextNoteIndex);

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
      if (loading) {
        return;
      }

      if (currentRoute.kind === "table") {
        return;
      }

      if (currentRoute.kind === "create") {
        const createReferenceId = currentRoute.afterId ?? currentRoute.beforeId;

        if (
          createReferenceId &&
          !notes.some((note) => note.id === createReferenceId)
        ) {
          navigateToTableRoute({ kind: "create" }, { replace: true });
        }

        return;
      }

      if (currentRoute.kind === "edit") {
        if (!notes.some((note) => note.id === currentRoute.noteId)) {
          navigateToTableRoute(emptyTableRoute(), { replace: true });
        }

        return;
      }

      const targetIndex = slideshowBaseNotes?.findIndex(
        (note) => note.id === currentRoute.noteId,
      );

      if (targetIndex == undefined || targetIndex < 0) {
        const pendingLanding = pendingSlideshowLandingRef.current;

        // A delete that removed this route's note recorded where to land. The
        // Route itself is intentionally still on the removed note for the render
        // This effect runs for, so consume the intent instead of treating the
        // Hand-off as a vanished slide.
        if (
          pendingLanding &&
          pendingLanding.removedId === currentRoute.noteId
        ) {
          pendingSlideshowLandingRef.current = undefined;
          let value;
          if (pendingLanding.landingId == undefined) {
            value = emptyTableRoute();
          } else {
            value = slideshowRoute(pendingLanding.landingId);
          }
          navigateToTableRoute(value, { replace: true });
          return;
        }

        navigateToTableRoute(emptyTableRoute(), { replace: true });
        return;
      }

      if (
        currentRoute.previewKind &&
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
    jumpPreview,
    jumpToPreview,
    movePreview,
    navigateToTableRoute,
    openPreview,
    openSlideshow,
    pendingSlideshowLandingRef,
    slideshowFilterConditions,
    slideshowIndex,
    slideshowNotes,
    slideshowOpen,
    slideshowRoute,
    slideshowRouteActive,
  };
};

export interface PendingSlideshowLanding {
  removedId: number;
  landingId: number | undefined;
}

interface UseTableSlideshowOptions {
  collectionId: number | undefined;
  conditions: FilterCondition[];
  currentRoute: SlideshowRoute;
  focusRestoreNoteIdRef: RefObject<number | undefined>;
  loading: boolean;
  navigate: (url: string, options?: { replace?: boolean }) => void;
  notes: Note[];
  orderedNotes: Note[];
  pathname: string;
  resetColumnScroll: () => void;
  setActiveNoteId: (noteId: number | undefined) => void;
  sortDirection: SortDirection;
  sortKey: string | undefined;
}
