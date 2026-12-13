import { useEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import { applyNoteView } from "./noteView";
import { dataColumns, defaultSortKey, validSortKeys } from "./tableColumns";
import {
  buildTableHash,
  conditionsFromRoute,
  emptyTableRoute,
  hasSlideshowContext,
  previewKinds,
  validPreviewKinds,
} from "./tableRoute";
import type {
  TableRoute,
  TableRouteInput,
  TableSlideshowContext,
} from "./tableRoute";
import type { FilterCondition, Note, SortDirection } from "../types/domain";

type SlideshowRoute = TableRoute;

export interface PendingSlideshowLanding {
  removedId: number;
  landingId: number | null;
}

interface UseTableSlideshowOptions {
  collectionId: number | null;
  conditions: FilterCondition[];
  currentRoute: SlideshowRoute;
  focusRestoreNoteIdRef: RefObject<number | null>;
  loading: boolean;
  navigate: (url: string, options?: { replace?: boolean }) => void;
  notes: Note[];
  orderedNotes: Note[];
  pathname: string;
  resetColumnScroll: () => void;
  setActiveNoteId: (noteId: number | null) => void;
  sortDirection: SortDirection;
  sortKey: string | null;
}

// The slideshow's route side: the frozen list it walks, the URL that names the
// open note and its preview, and the route writes every entry point shares.
export function useTableSlideshow({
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
  const [slideshowNotes, setSlideshowNotes] = useState<Note[]>([]);
  // A delete from the Notes editor records the slide it should land on before
  // it removes the note. The route-sync effect is the single place that reacts
  // to a route whose note has left the list, so it consumes this intent and
  // moves the slideshow on rather than bouncing to the Table.
  const pendingSlideshowLandingRef = useRef<PendingSlideshowLanding | null>(
    null,
  );

  const slideshowRouteActive = currentRoute.kind === "slideshow";
  const slideshowIndex = slideshowRouteActive
    ? slideshowNotes.findIndex((note) => note.id === currentRoute.noteId)
    : -1;
  // The header chip names the filter the walk is actually using: the route's
  // snapshot, not the live chips the table may have edited behind the room.
  const slideshowFilterConditions = slideshowRouteActive
    ? conditionsFromRoute(currentRoute)
    : conditions;
  // The room only exists once both the route and its frozen list have landed.
  // Everything that hides the page behind it keys off the same condition, so a
  // cold link or a list still settling can never leave a dead, inert screen.
  const slideshowOpen =
    slideshowRouteActive && slideshowNotes.length > 0 && slideshowIndex >= 0;

  // The note list encoded in a slideshow URL (filter + sort snapshot taken
  // when the slideshow was opened). Recomputed live so a cold-opened tab
  // (new tab, refresh, bookmark) rebuilds the same 1/6-style list instead
  // of falling back to the unfiltered collection order.
  const slideshowContextNotes = useMemo(() => {
    if (currentRoute.kind !== "slideshow") {
      return null;
    }

    if (!hasSlideshowContext(currentRoute)) {
      return null;
    }

    const contextConditions = conditionsFromRoute(currentRoute);
    const contextSortKey =
      currentRoute.slideshowSortKey &&
      validSortKeys.has(currentRoute.slideshowSortKey)
        ? currentRoute.slideshowSortKey
        : defaultSortKey;
    const contextSortDirection =
      currentRoute.slideshowSortDirection === "desc" ? "desc" : "asc";

    return applyNoteView(notes, {
      conditions: contextConditions,
      searchColumns: dataColumns,
      sortDirection: contextSortDirection,
      sortKey: contextSortKey,
    });
  }, [currentRoute, notes]);

  function navigateToTableRoute(
    nextRoute: TableRouteInput,
    { replace = false }: { replace?: boolean } = {},
  ) {
    const nextHash = buildTableHash(nextRoute);
    const nextUrl = `${pathname}${nextHash}`;
    navigate(nextUrl, { replace });
  }

  // Context carried on every slideshow URL: the filter+sort snapshot the
  // list was opened with. In-slideshow moves reuse the route's snapshot so
  // the list stays frozen; a fresh open snapshots the live table instead.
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

    return {
      slideshowCollectionId: Number.isInteger(collectionId)
        ? collectionId
        : null,
      slideshowConditions: conditions,
      slideshowSortDirection: sortDirection,
      slideshowSortKey: sortKey,
    };
  }

  // One shape for every slideshow URL: the context snapshot the list was
  // opened with, plus the optional overlay/preview state. Callers vary only
  // the Note and those flags, so the route is built in one place.
  function slideshowRoute(
    noteId: number | null,
    overrides: Partial<TableRoute> = {},
  ): TableRouteInput {
    return {
      kind: "slideshow",
      noteId,
      overlayCreate: false,
      overlayEdit: false,
      previewKind: null,
      ...slideshowRouteContext(),
      ...overrides,
    };
  }

  // Keep the open slideshow showing current note objects: an edit updates the
  // note in place, and a note that left the collection drops out of the list.
  function refreshSlideshowNotes(current: Note[]): Note[] {
    if (!current.length) {
      return current;
    }

    const notesById = new Map(notes.map((note) => [note.id, note]));
    const nextNotes = current
      .map((note) => notesById.get(note.id))
      .filter((note): note is Note => Boolean(note));

    if (
      nextNotes.length === current.length &&
      nextNotes.every((note, index) => note === current[index])
    ) {
      return current;
    }

    return nextNotes;
  }

  useEffect(() => {
    if (!slideshowRouteActive || !slideshowNotes.length) {
      return;
    }

    setSlideshowNotes(refreshSlideshowNotes);
    // The helper rebuilds from the same live rows; `notes` is the input that
    // decides whether the list changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes, slideshowNotes.length, slideshowRouteActive]);

  // Keep the route and the slideshow list in step: a route naming a note the
  // list no longer holds goes back to the table, and a route that is open
  // fills the list from the table's order or from the URL's own context.
  function syncSlideshowToRoute() {
    if (loading) {
      return;
    }

    if (currentRoute.kind === "table") {
      setSlideshowNotes([]);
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

      setSlideshowNotes([]);
      return;
    }

    if (currentRoute.kind === "edit") {
      if (!notes.some((note) => note.id === currentRoute.noteId)) {
        navigateToTableRoute(emptyTableRoute(), { replace: true });
        return;
      }

      setSlideshowNotes([]);
      return;
    }

    const hasSlideshowUrlContext = hasSlideshowContext(currentRoute);
    // A slideshow URL carrying filter+sort context rebuilds that exact list,
    // so a new tab, refresh, or bookmark keeps the same 1/N position. Without
    // context the slideshow walks the table's own order: filters start empty
    // and the sort is the collection's saved one.
    const baseNotes = hasSlideshowUrlContext
      ? (slideshowContextNotes ?? [])
      : orderedNotes;

    const targetIndex = baseNotes.findIndex(
      (note) => note.id === currentRoute.noteId,
    );

    if (targetIndex < 0) {
      const pendingLanding = pendingSlideshowLandingRef.current;

      // A delete that removed this route's note recorded where to land. The
      // route itself is intentionally still on the removed note for the render
      // this effect runs for, so consume the intent instead of treating the
      // hand-off as a vanished slide.
      if (pendingLanding && pendingLanding.removedId === currentRoute.noteId) {
        pendingSlideshowLandingRef.current = null;
        navigateToTableRoute(
          pendingLanding.landingId == null
            ? emptyTableRoute()
            : slideshowRoute(pendingLanding.landingId),
          { replace: true },
        );
        return;
      }

      navigateToTableRoute(emptyTableRoute(), { replace: true });
      return;
    }

    setSlideshowNotes((current) => {
      if (
        current.length === baseNotes.length &&
        current.every((note, index) => note.id === baseNotes[index]?.id)
      ) {
        return current;
      }

      return baseNotes;
    });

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
          previewKind: null,
          slideshowCollectionId: currentRoute.slideshowCollectionId,
          slideshowConditions: currentRoute.slideshowConditions,
          slideshowSortDirection: currentRoute.slideshowSortDirection,
          slideshowSortKey: currentRoute.slideshowSortKey,
        },
        { replace: true },
      );
    }
  }

  // The route fields are the data the helpers read; adding the helpers
  // themselves would rerun this on every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(syncSlideshowToRoute, [
    collectionId,
    currentRoute,
    loading,
    notes,
    orderedNotes,
    slideshowContextNotes,
    slideshowNotes.length,
  ]);

  function openSlideshow(startId?: number | null) {
    setActiveNoteId(null);
    const noteId = startId ?? null;

    if (!noteId) {
      return;
    }

    navigateToTableRoute(slideshowRoute(noteId));
  }

  function closeSlideshow() {
    focusRestoreNoteIdRef.current = currentRoute.noteId;
    setActiveNoteId(currentRoute.noteId);
    resetColumnScroll();
    navigateToTableRoute(emptyTableRoute(), { replace: true });
  }

  function changeSlideshowIndex(
    updater: number | ((currentIndex: number) => number),
  ) {
    if (!slideshowNotes.length || !slideshowRouteActive) {
      return;
    }

    const currentIndexValue = slideshowNotes.findIndex(
      (note) => note.id === currentRoute.noteId,
    );
    const resolvedIndex =
      typeof updater === "function" ? updater(currentIndexValue) : updater;
    const boundedIndex =
      ((resolvedIndex % slideshowNotes.length) + slideshowNotes.length) %
      slideshowNotes.length;
    const nextNote = slideshowNotes.at(boundedIndex);

    if (!nextNote) {
      return;
    }

    navigateToTableRoute(slideshowRoute(nextNote.id));
  }

  function openPreview(noteId: number, previewKind: string) {
    if (!validPreviewKinds.has(previewKind)) {
      return;
    }

    navigateToTableRoute(slideshowRoute(noteId, { previewKind }));
  }

  function closePreview(noteId: number) {
    navigateToTableRoute(slideshowRoute(noteId), { replace: true });
  }

  function movePreview(offset: number) {
    if (
      !slideshowRouteActive ||
      !slideshowNotes.length ||
      !currentRoute.previewKind
    ) {
      return;
    }

    const direction = offset >= 0 ? 1 : -1;
    let nextNoteIndex = slideshowNotes.findIndex(
      (note) => note.id === currentRoute.noteId,
    );

    if (nextNoteIndex < 0) {
      return;
    }

    let nextItems: string[] = previewKinds.filter((kind) =>
      validPreviewKinds.has(kind),
    );
    let nextItemIndex = nextItems.findIndex(
      (kind) => kind === currentRoute.previewKind,
    );

    if (nextItemIndex < 0) {
      nextItemIndex = direction > 0 ? -1 : nextItems.length;
    }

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
      nextItemIndex = direction > 0 ? 0 : nextItems.length - 1;
      remainingSteps -= 1;
    }

    navigateToTableRoute(
      slideshowRoute(slideshowNotes[nextNoteIndex].id, {
        previewKind: nextItems[nextItemIndex],
      }),
    );
  }

  // The absolute sibling of movePreview: jump straight to the Nth page of the
  // preview sequence (front/back across every note), so the popover's counter
  // can be typed into. `position` is 1-based, matching how the counter reads.
  function jumpToPreview(position: number) {
    if (
      !slideshowRouteActive ||
      !slideshowNotes.length ||
      !currentRoute.previewKind
    ) {
      return;
    }

    const kinds = previewKinds.filter((kind) => validPreviewKinds.has(kind));
    const perNote = kinds.length;

    if (!perNote) {
      return;
    }

    const target = Math.min(
      Math.max(position, 1),
      slideshowNotes.length * perNote,
    );
    const nextNoteIndex = Math.floor((target - 1) / perNote);
    const nextItemIndex = (target - 1) % perNote;
    const nextNote = slideshowNotes.at(nextNoteIndex);

    if (!nextNote) {
      return;
    }

    navigateToTableRoute(
      slideshowRoute(nextNote.id, {
        previewKind: kinds[nextItemIndex],
      }),
    );
  }

  // The absolute sibling of movePreview: jump straight to the first or last
  // page of the same positional sequence, without counting steps. Returns
  // whether the preview moved, so its key handler only suppresses the key's
  // native behaviour when there was somewhere to go.
  function jumpPreview(edge: "start" | "end"): boolean {
    if (
      !slideshowRouteActive ||
      !slideshowNotes.length ||
      !currentRoute.previewKind
    ) {
      return false;
    }

    const atStart = edge === "start";
    const nextNoteIndex = atStart ? 0 : slideshowNotes.length - 1;
    const nextKind = atStart ? "front" : "back";
    const nextNote = slideshowNotes.at(nextNoteIndex);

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
    setSlideshowNotes,
    slideshowFilterConditions,
    slideshowIndex,
    slideshowNotes,
    slideshowOpen,
    slideshowRoute,
    slideshowRouteActive,
  };
}
