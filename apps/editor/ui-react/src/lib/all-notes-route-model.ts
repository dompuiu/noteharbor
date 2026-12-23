import type DomainTypes from "../types/domain";
import allNotesColumnsModule from "./all-notes-columns";
import tableColumnsModule from "./table-columns";

interface SavedSort {
  readonly sortKey: string | undefined;
  readonly sortDirection: DomainTypes.SortDirection;
}

const { allNotesDefaultSortKey } = allNotesColumnsModule,
  { validSortKeys } = tableColumnsModule,
  slideshowHashPattern =
    /^#slideshow\/(?<noteId>\d+)(?:\/preview\/(?<previewKind>front|back))?$/,
  normalizeSortKey = function normalizeSortKey(
    raw: string | undefined,
  ): string | undefined {
    if (raw === allNotesDefaultSortKey) {
      return allNotesDefaultSortKey;
    }

    if (raw !== undefined && validSortKeys.has(raw)) {
      return raw;
    }
    return undefined;
  },
  parseSlideshowHash = function parseSlideshowHash(
    hash: string | undefined,
  ): { noteId: number; previewKind: string | undefined } | undefined {
    const match = slideshowHashPattern.exec(hash ?? "");

    if (!match) {
      return undefined;
    }

    return {
      noteId: Number(match[1]),
      previewKind: match[2],
    };
  },
  resolveSortState = function resolveSortState({
    hasRouteSort,
    routeSortKey,
    dirParam,
    savedSort,
  }: {
    readonly hasRouteSort: boolean;
    readonly routeSortKey: string | undefined;
    readonly dirParam: string | null | undefined;
    readonly savedSort: SavedSort;
  }): {
    sortDirection: DomainTypes.SortDirection;
    sortKey: string | undefined;
  } {
    if (!hasRouteSort) {
      return {
        sortDirection: savedSort.sortDirection,
        sortKey: savedSort.sortKey,
      };
    }

    let sortDirection: DomainTypes.SortDirection = "asc";
    if (
      routeSortKey !== undefined &&
      routeSortKey !== "" &&
      dirParam === "desc"
    ) {
      sortDirection = "desc";
    }
    return { sortDirection, sortKey: routeSortKey };
  },
  findSlideshowIndex = function findSlideshowIndex(
    visibleNotes: readonly { readonly id: number }[],
    slideshowNoteId: number | undefined,
  ): number {
    if (slideshowNoteId === undefined || slideshowNoteId === 0) {
      return -1;
    }
    return visibleNotes.findIndex((note) => note.id === slideshowNoteId);
  },
  boundedSlideshowIndex = function boundedSlideshowIndex(
    updater: number | ((current: number) => number),
    currentIndex: number,
    count: number,
  ): number {
    if (typeof updater === "function") {
      const resolvedIndex = updater(currentIndex);
      return ((resolvedIndex % count) + count) % count;
    }
    return ((updater % count) + count) % count;
  },
  previewDirection = function previewDirection(offset: number): -1 | 1 {
    if (offset >= 0) {
      return 1;
    }
    return -1;
  },
  initialPreviewItemIndex = function initialPreviewItemIndex(
    previewKinds: readonly string[],
    previewKind: string,
    direction: -1 | 1,
  ): number {
    const index = previewKinds.indexOf(previewKind);

    if (index !== -1) {
      return index;
    }

    if (direction > 0) {
      return -1;
    }
    return previewKinds.length;
  },
  wrapNoteIndex = function wrapNoteIndex(
    noteIndex: number,
    direction: -1 | 1,
    visibleCount: number,
  ): number {
    return (noteIndex + direction + visibleCount) % visibleCount;
  },
  edgeItemIndex = function edgeItemIndex(
    direction: -1 | 1,
    itemCount: number,
  ): number {
    if (direction > 0) {
      return 0;
    }
    return itemCount - 1;
  },
  advancePreviewTarget = function advancePreviewTarget({
    direction,
    itemIndex,
    noteIndex,
    previewKinds,
    remainingSteps,
    visibleCount,
  }: {
    readonly direction: -1 | 1;
    readonly itemIndex: number;
    readonly noteIndex: number;
    readonly previewKinds: readonly string[];
    readonly remainingSteps: number;
    readonly visibleCount: number;
  }): { itemIndex: number; noteIndex: number } {
    let nextItemIndex = itemIndex,
      nextNoteIndex = noteIndex,
      steps = remainingSteps;

    while (steps > 0) {
      const candidateIndex = nextItemIndex + direction;

      if (candidateIndex >= 0 && candidateIndex < previewKinds.length) {
        nextItemIndex = candidateIndex;
      } else {
        nextNoteIndex = wrapNoteIndex(nextNoteIndex, direction, visibleCount);
        nextItemIndex = edgeItemIndex(direction, previewKinds.length);
      }

      steps -= 1;
    }

    return { itemIndex: nextItemIndex, noteIndex: nextNoteIndex };
  },
  previewMoveTarget = function previewMoveTarget({
    offset,
    previewKind,
    previewKinds,
    slideshowIndex,
    visibleNotes,
  }: {
    readonly offset: number;
    readonly previewKind: string;
    readonly previewKinds: readonly string[];
    readonly slideshowIndex: number;
    readonly visibleNotes: readonly { readonly id: number }[];
  }): { itemIndex: number; noteIndex: number } | undefined {
    if (slideshowIndex < 0) {
      return undefined;
    }

    const direction = previewDirection(offset),
      itemIndex = initialPreviewItemIndex(previewKinds, previewKind, direction);

    return advancePreviewTarget({
      direction,
      itemIndex,
      noteIndex: slideshowIndex,
      previewKinds,
      remainingSteps: Math.abs(offset),
      visibleCount: visibleNotes.length,
    });
  },
  edgeNoteIndex = function edgeNoteIndex(
    edge: "start" | "end",
    visibleNotes: readonly { readonly id: number }[],
  ): number {
    if (edge === "start") {
      return 0;
    }
    return visibleNotes.length - 1;
  },
  edgePreviewKind = function edgePreviewKind(
    edge: "start" | "end",
    previewKinds: readonly string[],
  ): string | undefined {
    if (edge === "start") {
      return previewKinds[0];
    }
    return previewKinds.at(-1);
  },
  allNotesRouteModel = {
    boundedSlideshowIndex,
    edgeNoteIndex,
    edgePreviewKind,
    findSlideshowIndex,
    normalizeSortKey,
    parseSlideshowHash,
    previewMoveTarget,
    resolveSortState,
  };

export default allNotesRouteModel;
