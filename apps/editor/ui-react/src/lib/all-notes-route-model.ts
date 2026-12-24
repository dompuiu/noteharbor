import type DomainTypes from "../types/domain";
import allNotesColumnsModule from "./all-notes-columns";
import tableColumnsModule from "./table-columns";

interface SavedSort {
  readonly sortKey: string | undefined;
  readonly sortDirection: DomainTypes.SortDirection;
}

interface SortStateInput {
  readonly dirParam: string | null | undefined;
  readonly hasRouteSort: boolean;
  readonly routeSortKey: string | undefined;
  readonly savedSort: SavedSort;
}

interface SortStateResult {
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
}

interface AdvancePreviewInput {
  readonly direction: -1 | 1;
  readonly itemIndex: number;
  readonly noteIndex: number;
  readonly previewKinds: readonly string[];
  readonly remainingSteps: number;
  readonly visibleCount: number;
}

interface PreviewTarget {
  readonly itemIndex: number;
  readonly noteIndex: number;
}

interface PreviewStepCounts {
  readonly itemCount: number;
  readonly visibleCount: number;
}

interface PreviewMoveInput {
  readonly offset: number;
  readonly previewKind: string;
  readonly previewKinds: readonly string[];
  readonly slideshowIndex: number;
  readonly visibleNotes: readonly { readonly id: number }[];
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
  resolveRouteSortDirection = function resolveRouteSortDirection(
    routeSortKey: string | undefined,
    directionParameter: string | null | undefined,
  ): DomainTypes.SortDirection {
    if (
      routeSortKey !== undefined &&
      routeSortKey !== "" &&
      directionParameter === "desc"
    ) {
      return "desc";
    }
    return "asc";
  },
  resolveSortState = function resolveSortState({
    hasRouteSort,
    routeSortKey,
    dirParam,
    savedSort,
  }: SortStateInput): SortStateResult {
    if (!hasRouteSort) {
      return {
        sortDirection: savedSort.sortDirection,
        sortKey: savedSort.sortKey,
      };
    }

    return {
      sortDirection: resolveRouteSortDirection(routeSortKey, dirParam),
      sortKey: routeSortKey,
    };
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
  advancePreviewStep = function advancePreviewStep(
    target: PreviewTarget,
    direction: -1 | 1,
    counts: PreviewStepCounts,
  ): PreviewTarget {
    const candidateIndex = target.itemIndex + direction;

    if (candidateIndex >= 0 && candidateIndex < counts.itemCount) {
      return { itemIndex: candidateIndex, noteIndex: target.noteIndex };
    }

    return {
      itemIndex: edgeItemIndex(direction, counts.itemCount),
      noteIndex: wrapNoteIndex(
        target.noteIndex,
        direction,
        counts.visibleCount,
      ),
    };
  },
  advancePreviewTarget = function advancePreviewTarget({
    direction,
    itemIndex,
    noteIndex,
    previewKinds,
    remainingSteps,
    visibleCount,
  }: AdvancePreviewInput): PreviewTarget {
    let target: PreviewTarget = { itemIndex, noteIndex },
      steps = remainingSteps;
    const counts = { itemCount: previewKinds.length, visibleCount };

    while (steps > 0) {
      target = advancePreviewStep(target, direction, counts);
      steps -= 1;
    }

    return target;
  },
  previewMoveInputFor = function previewMoveInputFor(
    input: PreviewMoveInput,
    direction: -1 | 1,
    itemIndex: number,
  ): AdvancePreviewInput {
    return {
      direction,
      itemIndex,
      noteIndex: input.slideshowIndex,
      previewKinds: input.previewKinds,
      remainingSteps: Math.abs(input.offset),
      visibleCount: input.visibleNotes.length,
    };
  },
  previewMoveTarget = function previewMoveTarget(
    input: PreviewMoveInput,
  ): PreviewTarget | undefined {
    if (input.slideshowIndex < 0) {
      return undefined;
    }

    const direction = previewDirection(input.offset),
      itemIndex = initialPreviewItemIndex(
        input.previewKinds,
        input.previewKind,
        direction,
      );

    return advancePreviewTarget(
      previewMoveInputFor(input, direction, itemIndex),
    );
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
