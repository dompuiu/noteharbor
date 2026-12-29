/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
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

interface SlideshowPreviewContext {
  readonly currentRoute: SlideshowRoute;
  readonly slideshowNotes: readonly DomainTypes.Note[];
}

interface PreviewEdgeOptions extends SlideshowPreviewContext {
  readonly edge: "start" | "end";
}

interface PreviewPositionOptions extends SlideshowPreviewContext {
  readonly position: number;
}

const { previewKinds } = tableRouteModule,
  activePreviewKindSolid = function activePreviewKindSolid(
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
  hasActiveSlideshowPreviewSolid = function hasActiveSlideshowPreviewSolid(
    currentRoute: SlideshowRoute,
    slideshowNotes: readonly DomainTypes.Note[],
  ): boolean {
    return (
      activePreviewKindSolid(currentRoute) !== undefined &&
      slideshowNotes.length > 0
    );
  },
  validPreviewItemsSolid = function validPreviewItemsSolid(): string[] {
    return [...previewKinds];
  },
  boundedNoteAtSolid = function boundedNoteAtSolid(
    notesSolid: readonly DomainTypes.Note[],
    indexSolid: number,
  ): DomainTypes.Note | undefined {
    const boundedIndexSolid =
      ((indexSolid % notesSolid.length) + notesSolid.length) %
      notesSolid.length;
    return notesSolid.at(boundedIndexSolid);
  },
  resolveNextSlideshowNoteSolid = function resolveNextSlideshowNoteSolid(
    notesSolid: readonly DomainTypes.Note[],
    currentRoute: SlideshowRoute,
    updaterSolid: number | ((currentIndex: number) => number),
  ): DomainTypes.Note | undefined {
    const currentIndexValueSolid = notesSolid.findIndex(
      (noteSolid) => noteSolid.id === currentRoute.noteId,
    );
    let resolvedIndexSolid = 0;

    if (typeof updaterSolid === "function") {
      resolvedIndexSolid = updaterSolid(currentIndexValueSolid);
    } else {
      resolvedIndexSolid = updaterSolid;
    }
    return boundedNoteAtSolid(notesSolid, resolvedIndexSolid);
  },
  resolvePreviewDirectionSolid = function resolvePreviewDirectionSolid(
    offsetSolid: number,
  ): number {
    if (offsetSolid >= 0) {
      return 1;
    }
    return -1;
  },
  initialPreviewItemIndexSolid = function initialPreviewItemIndexSolid(
    itemsSolid: readonly string[],
    previewKindSolid: string,
    directionSolid: number,
  ): number {
    const indexSolid = itemsSolid.indexOf(previewKindSolid);

    if (indexSolid !== -1) {
      return indexSolid;
    }
    if (directionSolid > 0) {
      return -1;
    }
    return itemsSolid.length;
  },
  createPreviewCursorSolid = function createPreviewCursorSolid(
    offsetSolid: number,
    previewKindSolid: string,
    nextNoteIndexSolid: number,
  ): PreviewCursor {
    const directionSolid = resolvePreviewDirectionSolid(offsetSolid),
      nextItemsSolid = validPreviewItemsSolid();

    return {
      direction: directionSolid,
      nextItemIndex: initialPreviewItemIndexSolid(
        nextItemsSolid,
        previewKindSolid,
        directionSolid,
      ),
      nextItems: nextItemsSolid,
      nextNoteIndex: nextNoteIndexSolid,
      remainingSteps: Math.abs(offsetSolid),
    };
  },
  wrapPreviewCursorSolid = function wrapPreviewCursorSolid(
    cursorSolid: PreviewCursor,
    noteCountSolid: number,
  ): void {
    Reflect.set(
      cursorSolid,
      "nextNoteIndex",
      (cursorSolid.nextNoteIndex + cursorSolid.direction + noteCountSolid) %
        noteCountSolid,
    );
    Reflect.set(cursorSolid, "nextItems", [...previewKinds]);
    if (cursorSolid.direction > 0) {
      Reflect.set(cursorSolid, "nextItemIndex", 0);
    } else {
      Reflect.set(
        cursorSolid,
        "nextItemIndex",
        cursorSolid.nextItems.length - 1,
      );
    }
  },
  advancePreviewCursorSolid = function advancePreviewCursorSolid(
    cursorSolid: PreviewCursor,
    noteCountSolid: number,
  ): void {
    while (cursorSolid.remainingSteps > 0) {
      const candidateIndexSolid =
        cursorSolid.nextItemIndex + cursorSolid.direction;

      if (
        candidateIndexSolid >= 0 &&
        candidateIndexSolid < cursorSolid.nextItems.length
      ) {
        Reflect.set(cursorSolid, "nextItemIndex", candidateIndexSolid);
      } else {
        wrapPreviewCursorSolid(cursorSolid, noteCountSolid);
      }
      Reflect.set(
        cursorSolid,
        "remainingSteps",
        cursorSolid.remainingSteps - 1,
      );
    }
  },
  jumpPreviewTargetSolid = function jumpPreviewTargetSolid(
    edge: "start" | "end",
    notesSolid: readonly DomainTypes.Note[],
  ): JumpPreviewTarget {
    if (edge === "start") {
      return { nextKind: "front", nextNote: notesSolid.at(0) };
    }
    return { nextKind: "back", nextNote: notesSolid.at(-1) };
  },
  previewCursorForRouteSolid = function previewCursorForRouteSolid(
    currentRoute: SlideshowRoute,
    slideshowNotes: readonly DomainTypes.Note[],
    offsetSolid: number,
  ): PreviewCursor | undefined {
    const previewKindSolid = activePreviewKindSolid(currentRoute);
    if (previewKindSolid === undefined || slideshowNotes.length === 0) {
      return undefined;
    }
    {
      const nextNoteIndexSolid = slideshowNotes.findIndex(
        (noteSolid) => noteSolid.id === currentRoute.noteId,
      );

      if (nextNoteIndexSolid === -1) {
        return undefined;
      }
      return createPreviewCursorSolid(
        offsetSolid,
        previewKindSolid,
        nextNoteIndexSolid,
      );
    }
  },
  movedPreviewCursorSolid = function movedPreviewCursorSolid(
    currentRoute: SlideshowRoute,
    slideshowNotes: readonly DomainTypes.Note[],
    offsetSolid: number,
  ): PreviewCursor | undefined {
    const cursorSolid = previewCursorForRouteSolid(
      currentRoute,
      slideshowNotes,
      offsetSolid,
    );

    if (!cursorSolid) {
      return undefined;
    }
    advancePreviewCursorSolid(cursorSolid, slideshowNotes.length);
    return cursorSolid;
  },
  resolveMovedPreviewSolid = function resolveMovedPreviewSolid(
    currentRoute: SlideshowRoute,
    slideshowNotes: readonly DomainTypes.Note[],
    offsetSolid: number,
  ): PreviewNavigationTarget | undefined {
    const cursorSolid = movedPreviewCursorSolid(
      currentRoute,
      slideshowNotes,
      offsetSolid,
    );

    if (!cursorSolid) {
      return undefined;
    }
    return {
      noteId: slideshowNotes[cursorSolid.nextNoteIndex].id,
      previewKind: cursorSolid.nextItems[cursorSolid.nextItemIndex],
    };
  },
  resolveJumpPositionSolid = function resolveJumpPositionSolid(
    position: number,
    noteCountSolid: number,
    perNoteSolid: number,
  ): { readonly kindIndex: number; readonly noteIndex: number } {
    const targetSolid = Math.min(
      Math.max(position, 1),
      noteCountSolid * perNoteSolid,
    );

    return {
      kindIndex: (targetSolid - 1) % perNoteSolid,
      noteIndex: Math.floor((targetSolid - 1) / perNoteSolid),
    };
  },
  previewJumpTargetForSolid = function previewJumpTargetForSolid(
    position: number,
    slideshowNotes: readonly DomainTypes.Note[],
    kindsSolid: readonly string[],
  ): PreviewNavigationTarget | undefined {
    const jumpSolid = resolveJumpPositionSolid(
        position,
        slideshowNotes.length,
        kindsSolid.length,
      ),
      nextNote = slideshowNotes.at(jumpSolid.noteIndex);

    if (!nextNote) {
      return undefined;
    }

    return {
      noteId: nextNote.id,
      previewKind: kindsSolid[jumpSolid.kindIndex],
    };
  },
  resolveJumpPreviewSolid = function resolveJumpPreviewSolid(
    optionsSolid: PreviewPositionOptions,
  ): PreviewNavigationTarget | undefined {
    const { currentRoute, position, slideshowNotes } = optionsSolid,
      kindsSolid = validPreviewItemsSolid();

    if (
      !hasActiveSlideshowPreviewSolid(currentRoute, slideshowNotes) ||
      kindsSolid.length === 0
    ) {
      return undefined;
    }
    return previewJumpTargetForSolid(position, slideshowNotes, kindsSolid);
  },
  edgePreviewTargetSolid = function edgePreviewTargetSolid(
    currentRoute: SlideshowRoute,
    edge: "start" | "end",
    slideshowNotes: readonly DomainTypes.Note[],
  ): PreviewNavigationTarget | undefined {
    const { nextKind, nextNote } = jumpPreviewTargetSolid(edge, slideshowNotes);

    if (
      !nextNote ||
      (nextNote.id === currentRoute.noteId &&
        nextKind === currentRoute.previewKind)
    ) {
      return undefined;
    }
    return { noteId: nextNote.id, previewKind: nextKind };
  },
  resolveJumpPreviewEdgeSolid = function resolveJumpPreviewEdgeSolid(
    optionsSolid: PreviewEdgeOptions,
  ): PreviewNavigationTarget | undefined {
    const { currentRoute, edge, slideshowNotes } = optionsSolid;

    if (!hasActiveSlideshowPreviewSolid(currentRoute, slideshowNotes)) {
      return undefined;
    }
    return edgePreviewTargetSolid(currentRoute, edge, slideshowNotes);
  },
  tableSlideshowPreviewModuleSolid = {
    resolveJumpPreview: resolveJumpPreviewSolid,
    resolveJumpPreviewEdge: resolveJumpPreviewEdgeSolid,
    resolveMovedPreview: resolveMovedPreviewSolid,
    resolveNextSlideshowNote: resolveNextSlideshowNoteSolid,
  };

export default tableSlideshowPreviewModuleSolid;
