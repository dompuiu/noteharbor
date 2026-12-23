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
  resolveMovedPreview = function resolveMovedPreview(
    currentRoute: SlideshowRoute,
    slideshowNotes: readonly DomainTypes.Note[],
    offset: number,
  ): PreviewNavigationTarget | undefined {
    if (
      currentRoute.kind !== "slideshow" ||
      slideshowNotes.length === 0 ||
      currentRoute.previewKind === undefined ||
      currentRoute.previewKind.length === 0
    ) {
      return undefined;
    }

    const nextNoteIndex = slideshowNotes.findIndex(
      (note) => note.id === currentRoute.noteId,
    );

    if (nextNoteIndex === -1) {
      return undefined;
    }

    {
      const cursor = createPreviewCursor(
        offset,
        currentRoute.previewKind,
        nextNoteIndex,
      );
      advancePreviewCursor(cursor, slideshowNotes.length);
      return {
        noteId: slideshowNotes[cursor.nextNoteIndex].id,
        previewKind: cursor.nextItems[cursor.nextItemIndex],
      };
    }
  },
  resolveJumpPreview = function resolveJumpPreview({
    currentRoute,
    position,
    slideshowNotes,
  }: PreviewPositionOptions): PreviewNavigationTarget | undefined {
    if (
      currentRoute.kind !== "slideshow" ||
      slideshowNotes.length === 0 ||
      currentRoute.previewKind === undefined ||
      currentRoute.previewKind.length === 0
    ) {
      return undefined;
    }

    const kinds = previewKinds.filter((kind) => validPreviewKinds.has(kind)),
      perNote = kinds.length;

    if (!perNote) {
      return undefined;
    }

    {
      const target = Math.min(
          Math.max(position, 1),
          slideshowNotes.length * perNote,
        ),
        nextNoteIndex = Math.floor((target - 1) / perNote),
        nextNote = slideshowNotes.at(nextNoteIndex);

      if (!nextNote) {
        return undefined;
      }

      return {
        noteId: nextNote.id,
        previewKind: kinds[(target - 1) % perNote],
      };
    }
  },
  resolveJumpPreviewEdge = function resolveJumpPreviewEdge({
    currentRoute,
    edge,
    slideshowNotes,
  }: PreviewEdgeOptions): PreviewNavigationTarget | undefined {
    if (
      currentRoute.kind !== "slideshow" ||
      slideshowNotes.length === 0 ||
      currentRoute.previewKind === undefined ||
      currentRoute.previewKind.length === 0
    ) {
      return undefined;
    }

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
  tableSlideshowPreviewModule = {
    resolveJumpPreview,
    resolveJumpPreviewEdge,
    resolveMovedPreview,
    resolveNextSlideshowNote,
  };

export default tableSlideshowPreviewModule;
