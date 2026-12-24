import tableRouteModule, { type TableRoute } from "./table-route";
import type DomainTypes from "../types/domain";

type SlideshowRoute = TableRoute;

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

interface PreviewNavigationTarget {
  readonly noteId: number;
  readonly previewKind: string;
}

interface PreviewEdgeOptions {
  readonly currentRoute: SlideshowRoute;
  readonly edge: "start" | "end";
  readonly slideshowNotes: readonly DomainTypes.Note[];
}

interface PreviewPositionOptions {
  readonly currentRoute: SlideshowRoute;
  readonly position: number;
  readonly slideshowNotes: readonly DomainTypes.Note[];
}

const { previewKinds, validPreviewKinds } = tableRouteModule,
  activePreviewKind = function activePreviewKind(
    currentRoute: SlideshowRoute,
  ): string | undefined {
    if (
      currentRoute.kind !== "slideshow" ||
      currentRoute.previewKind === undefined ||
      currentRoute.previewKind.length === 0
    ) {
      return undefined;
    }
    return currentRoute.previewKind;
  },
  hasActiveSlideshowPreview = function hasActiveSlideshowPreview(
    currentRoute: SlideshowRoute,
    slideshowNotes: readonly DomainTypes.Note[],
  ): boolean {
    return (
      activePreviewKind(currentRoute) !== undefined && slideshowNotes.length > 0
    );
  },
  validPreviewItems = function validPreviewItems(): string[] {
    return previewKinds.filter((kind) => validPreviewKinds.has(kind));
  },
  boundedNoteAt = function boundedNoteAt(
    notes: readonly DomainTypes.Note[],
    index: number,
  ): DomainTypes.Note | undefined {
    const boundedIndex = ((index % notes.length) + notes.length) % notes.length;
    return notes.at(boundedIndex);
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
    return boundedNoteAt(notes, resolvedIndex);
  },
  resolvePreviewDirection = function resolvePreviewDirection(
    offset: number,
  ): number {
    if (offset >= 0) {
      return 1;
    }
    return -1;
  },
  initialPreviewItemIndex = function initialPreviewItemIndex(
    items: readonly string[],
    previewKind: string,
    direction: number,
  ): number {
    const index = items.indexOf(previewKind);

    if (index !== -1) {
      return index;
    }
    if (direction > 0) {
      return -1;
    }
    return items.length;
  },
  createPreviewCursor = function createPreviewCursor(
    offset: number,
    previewKind: string,
    nextNoteIndex: number,
  ): PreviewCursor {
    const direction = resolvePreviewDirection(offset),
      nextItems = validPreviewItems();

    return {
      direction,
      nextItemIndex: initialPreviewItemIndex(nextItems, previewKind, direction),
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
      } else {
        wrapPreviewCursor(cursor, noteCount);
      }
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
  previewCursorForRoute = function previewCursorForRoute(
    currentRoute: SlideshowRoute,
    slideshowNotes: readonly DomainTypes.Note[],
    offset: number,
  ): PreviewCursor | undefined {
    const previewKind = activePreviewKind(currentRoute);
    if (previewKind === undefined || slideshowNotes.length === 0) {
      return undefined;
    }
    {
      const nextNoteIndex = slideshowNotes.findIndex(
        (note) => note.id === currentRoute.noteId,
      );

      if (nextNoteIndex === -1) {
        return undefined;
      }
      return createPreviewCursor(offset, previewKind, nextNoteIndex);
    }
  },
  movedPreviewCursor = function movedPreviewCursor(
    currentRoute: SlideshowRoute,
    slideshowNotes: readonly DomainTypes.Note[],
    offset: number,
  ): PreviewCursor | undefined {
    const cursor = previewCursorForRoute(currentRoute, slideshowNotes, offset);

    if (!cursor) {
      return undefined;
    }
    advancePreviewCursor(cursor, slideshowNotes.length);
    return cursor;
  },
  resolveMovedPreview = function resolveMovedPreview(
    currentRoute: SlideshowRoute,
    slideshowNotes: readonly DomainTypes.Note[],
    offset: number,
  ): PreviewNavigationTarget | undefined {
    const cursor = movedPreviewCursor(currentRoute, slideshowNotes, offset);

    if (!cursor) {
      return undefined;
    }
    return {
      noteId: slideshowNotes[cursor.nextNoteIndex].id,
      previewKind: cursor.nextItems[cursor.nextItemIndex],
    };
  },
  resolveJumpPosition = function resolveJumpPosition(
    position: number,
    noteCount: number,
    perNote: number,
  ): { readonly kindIndex: number; readonly noteIndex: number } {
    const target = Math.min(Math.max(position, 1), noteCount * perNote);

    return {
      kindIndex: (target - 1) % perNote,
      noteIndex: Math.floor((target - 1) / perNote),
    };
  },
  previewJumpTargetFor = function previewJumpTargetFor(
    position: number,
    slideshowNotes: readonly DomainTypes.Note[],
    kinds: readonly string[],
  ): PreviewNavigationTarget | undefined {
    const jump = resolveJumpPosition(
        position,
        slideshowNotes.length,
        kinds.length,
      ),
      nextNote = slideshowNotes.at(jump.noteIndex);

    if (!nextNote) {
      return undefined;
    }
    return { noteId: nextNote.id, previewKind: kinds[jump.kindIndex] };
  },
  resolveJumpPreview = function resolveJumpPreview(
    options: PreviewPositionOptions,
  ): PreviewNavigationTarget | undefined {
    const { currentRoute, position, slideshowNotes } = options,
      kinds = validPreviewItems();

    if (
      !hasActiveSlideshowPreview(currentRoute, slideshowNotes) ||
      kinds.length === 0
    ) {
      return undefined;
    }
    return previewJumpTargetFor(position, slideshowNotes, kinds);
  },
  edgePreviewTarget = function edgePreviewTarget(
    currentRoute: SlideshowRoute,
    edge: "start" | "end",
    slideshowNotes: readonly DomainTypes.Note[],
  ): PreviewNavigationTarget | undefined {
    const { nextKind, nextNote } = jumpPreviewTarget(edge, slideshowNotes);

    if (
      !nextNote ||
      (nextNote.id === currentRoute.noteId &&
        nextKind === currentRoute.previewKind)
    ) {
      return undefined;
    }
    return { noteId: nextNote.id, previewKind: nextKind };
  },
  resolveJumpPreviewEdge = function resolveJumpPreviewEdge(
    options: PreviewEdgeOptions,
  ): PreviewNavigationTarget | undefined {
    const { currentRoute, edge, slideshowNotes } = options;

    if (!hasActiveSlideshowPreview(currentRoute, slideshowNotes)) {
      return undefined;
    }
    return edgePreviewTarget(currentRoute, edge, slideshowNotes);
  },
  tableSlideshowPreviewModule = {
    resolveJumpPreview,
    resolveJumpPreviewEdge,
    resolveMovedPreview,
    resolveNextSlideshowNote,
  };

export default tableSlideshowPreviewModule;
