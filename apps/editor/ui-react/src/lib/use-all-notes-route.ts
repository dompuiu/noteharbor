import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import type DomainTypes from "../types/domain";
import allNotesColumnsModule from "./all-notes-columns";
import noteViewModule from "./note-view";
import tableColumnsModule from "./table-columns";

interface SavedSort {
  readonly sortKey: string | undefined;
  readonly sortDirection: DomainTypes.SortDirection;
}

interface UseAllNotesRouteOptions {
  readonly previewKinds: readonly string[];
  readonly savedSort: SavedSort;
  readonly setSavedSort: (sort: SavedSort) => void;
}

// The All notes screen's URL: the filter chips, the collection scope, the sort
// And the slideshow hash. Every control writes here and the view is read back
// From it, so a reload or a shared link opens the same screen.
const { addTagCondition, parseConditionsParam, serializeConditions } =
    noteViewModule,
  { allNotesDefaultSortKey } = allNotesColumnsModule,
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
  useAllNotesRoute = function useAllNotesRoute({
    previewKinds,
    savedSort,
    setSavedSort,
  }: UseAllNotesRouteOptions): {
    clearSortParam: () => void;
    conditions: readonly DomainTypes.FilterCondition[];
    handleApplyTagFilter: (
      tagName: string,
      options?: { readonly replace?: boolean },
    ) => void;
    handleChangeSlideshowIndex: (
      updater: number | ((current: number) => number),
      visibleNotes: readonly { readonly id: number }[],
    ) => void;
    handleClearFilters: () => void;
    handleClosePreview: (noteId: number) => void;
    handleCloseSlideshow: () => void;
    handleCollectionChange: (value: string) => void;
    handleConditionsChange: (
      updater:
        | readonly DomainTypes.FilterCondition[]
        | ((
            current: readonly DomainTypes.FilterCondition[],
          ) => readonly DomainTypes.FilterCondition[]),
    ) => void;
    handleOpenPreview: (noteId: number, kind: string) => void;
    handleResetView: () => void;
    handleSort: (key: string) => void;
    jumpPreview: (
      edge: "start" | "end",
      visibleNotes: readonly { readonly id: number }[],
    ) => boolean;
    jumpToPreview: (
      position: number,
      visibleNotes: readonly { readonly id: number }[],
    ) => void;
    movePreview: (
      offset: number,
      visibleNotes: readonly { readonly id: number }[],
    ) => void;
    openSlideshow: (noteId: number) => void;
    previewKind: string | undefined;
    rawCollection: number;
    slideshowActive: boolean;
    slideshowNoteId: number | undefined;
    sortDirection: DomainTypes.SortDirection;
    sortKey: string | undefined;
  } {
    const location = useLocation(),
      navigate = useNavigate(),
      [searchParameters, setSearchParameters] = useSearchParams(),
      conditionsParameter = searchParameters.get("fc") ?? "",
      conditions: readonly DomainTypes.FilterCondition[] =
        parseConditionsParam(conditionsParameter),
      rawCollection = Number(searchParameters.get("collection") ?? Number.NaN),
      routeSortKey = normalizeSortKey(
        searchParameters.get("sort") ?? undefined,
      ),
      hasRouteSort = searchParameters.has("sort"),
      { sortDirection, sortKey } = resolveSortState({
        dirParam: searchParameters.get("dir"),
        hasRouteSort,
        routeSortKey,
        savedSort,
      }),
      allNotesUrl = function allNotesUrl(hash = ""): {
        pathname: string;
        search: string;
        hash: string;
      } {
        return {
          hash,
          pathname: location.pathname,
          search: location.search,
        };
      },
      updateParameter = function updateParameter(
        name: string,
        value: string | number | undefined,
      ): void {
        setSearchParameters(
          (current: Readonly<URLSearchParams>) => {
            const next = new URLSearchParams(current);

            if (value === undefined || value === "") {
              next.delete(name);
            } else {
              next.set(name, String(value));
            }

            return next;
          },
          { replace: true },
        );
      },
      handleConditionsChange = function handleConditionsChange(
        updater:
          | readonly DomainTypes.FilterCondition[]
          | ((
              current: readonly DomainTypes.FilterCondition[],
            ) => readonly DomainTypes.FilterCondition[]),
      ): void {
        setSearchParameters(
          (current: Readonly<URLSearchParams>) => {
            const currentConditions = parseConditionsParam(
                current.get("fc") ?? "",
              ),
              next = new URLSearchParams(current);

            let nextConditions = currentConditions;
            if (typeof updater === "function") {
              nextConditions = updater(currentConditions);
            } else {
              nextConditions = updater;
            }

            if (nextConditions.length > 0) {
              next.set("fc", serializeConditions(nextConditions));
            } else {
              next.delete("fc");
            }

            return next;
          },
          { replace: true },
        );
      },
      handleSort = function handleSort(key: string): void {
        let nextSortKey: string | undefined = key,
          nextSortDirection: DomainTypes.SortDirection = "asc";

        if (sortKey === key) {
          if (sortDirection === "asc") {
            nextSortDirection = "desc";
          } else {
            nextSortKey = undefined;
          }
        }

        setSavedSort({
          sortDirection: nextSortDirection,
          sortKey: nextSortKey,
        });
        setSearchParameters(
          (current: Readonly<URLSearchParams>) => {
            const next = new URLSearchParams(current);

            if (nextSortKey === undefined) {
              next.delete("sort");
              next.delete("dir");
            } else {
              next.set("sort", nextSortKey);
              next.set("dir", nextSortDirection);
            }

            return next;
          },
          { replace: true },
        );
      },
      handleClearFilters = function handleClearFilters(): void {
        setSearchParameters(
          (current: Readonly<URLSearchParams>) => {
            const next = new URLSearchParams(current);
            next.delete("collection");
            next.delete("fc");
            return next;
          },
          { replace: true },
        );
      },
      clearSortParameter = function clearSortParameter(): void {
        setSearchParameters(
          (current: Readonly<URLSearchParams>) => {
            const next = new URLSearchParams(current);
            next.delete("sort");
            next.delete("dir");
            return next;
          },
          { replace: true },
        );
      },
      handleResetView = function handleResetView(): void {
        setSavedSort({ sortDirection: "asc", sortKey: undefined });
        setSearchParameters(
          (current: Readonly<URLSearchParams>) => {
            const next = new URLSearchParams(current);
            next.delete("collection");
            next.delete("fc");
            next.delete("sort");
            next.delete("dir");
            return next;
          },
          { replace: true },
        );
      },
      handleCollectionChange = function handleCollectionChange(
        value: string,
      ): void {
        updateParameter("collection", value);
      },
      handleApplyTagFilter = function handleApplyTagFilter(
        tagName: string,
        { replace = false }: { readonly replace?: boolean } = {},
      ): void {
        handleConditionsChange((current) =>
          addTagCondition(current, tagName, { replace }),
        );
      };

    // The slideshow hash names one note and, optionally, one page of its image
    // Popover. Walking the room replaces the entry so Back returns to the list.
    {
      const slideshowRoute = parseSlideshowHash(location.hash),
        slideshowNoteId = slideshowRoute?.noteId ?? undefined,
        previewKind = slideshowRoute?.previewKind ?? undefined,
        isSlideshowActive = slideshowNoteId !== undefined,
        openSlideshow = function openSlideshow(noteId: number): void {
          void navigate(allNotesUrl(`#slideshow/${noteId}`));
        },
        handleCloseSlideshow = function handleCloseSlideshow(): void {
          void navigate(allNotesUrl(), { replace: true });
        },
        applySlideshowIndex = function applySlideshowIndex(
          updater: number | ((current: number) => number),
          visibleNotes: readonly { readonly id: number }[],
          slideshowIndex: number,
        ): void {
          const boundedIndex = boundedSlideshowIndex(
              updater,
              slideshowIndex,
              visibleNotes.length,
            ),
            nextNote = visibleNotes.at(boundedIndex);

          if (nextNote) {
            void navigate(allNotesUrl(`#slideshow/${nextNote.id}`), {
              replace: true,
            });
          }
        },
        handleChangeSlideshowIndex = function handleChangeSlideshowIndex(
          updater: number | ((current: number) => number),
          visibleNotes: readonly { readonly id: number }[],
        ): void {
          const slideshowIndex = findSlideshowIndex(
            visibleNotes,
            slideshowNoteId,
          );

          if (visibleNotes.length === 0 || slideshowIndex < 0) {
            return;
          }

          applySlideshowIndex(updater, visibleNotes, slideshowIndex);
        },
        handleOpenPreview = function handleOpenPreview(
          noteId: number,
          kind: string,
        ): void {
          void navigate(allNotesUrl(`#slideshow/${noteId}/preview/${kind}`));
        },
        handleClosePreview = function handleClosePreview(noteId: number): void {
          void navigate(allNotesUrl(`#slideshow/${noteId}`), { replace: true });
        },
        navigateToPreviewTarget = function navigateToPreviewTarget({
          offset,
          previewKind: currentPreviewKind,
          slideshowIndex,
          visibleNotes,
        }: {
          readonly offset: number;
          readonly previewKind: string;
          readonly slideshowIndex: number;
          readonly visibleNotes: readonly { readonly id: number }[];
        }): void {
          const target = previewMoveTarget({
            offset,
            previewKind: currentPreviewKind,
            previewKinds,
            slideshowIndex,
            visibleNotes,
          });

          if (target) {
            void navigate(
              allNotesUrl(
                `#slideshow/${visibleNotes[target.noteIndex].id}/preview/${previewKinds[target.itemIndex]}`,
              ),
              { replace: true },
            );
          }
        },
        movePreview = function movePreview(
          offset: number,
          visibleNotes: readonly { readonly id: number }[],
        ): void {
          const slideshowIndex = findSlideshowIndex(
            visibleNotes,
            slideshowNoteId,
          );

          if (
            !isSlideshowActive ||
            visibleNotes.length === 0 ||
            previewKind === undefined ||
            previewKind === ""
          ) {
            return;
          }

          navigateToPreviewTarget({
            offset,
            previewKind,
            slideshowIndex,
            visibleNotes,
          });
        },
        jumpToPreview = function jumpToPreview(
          position: number,
          visibleNotes: readonly { readonly id: number }[],
        ): void {
          if (
            !isSlideshowActive ||
            visibleNotes.length === 0 ||
            previewKind === undefined ||
            previewKind === ""
          ) {
            return;
          }

          const perNote = previewKinds.length,
            target = Math.min(
              Math.max(position, 1),
              visibleNotes.length * perNote,
            ),
            nextNoteIndex = Math.floor((target - 1) / perNote),
            nextItemIndex = (target - 1) % perNote,
            nextNote = visibleNotes.at(nextNoteIndex);

          if (nextNote) {
            void navigate(
              allNotesUrl(
                `#slideshow/${nextNote.id}/preview/${previewKinds[nextItemIndex]}`,
              ),
              { replace: true },
            );
          }
        },
        doesJumpPreview = function doesJumpPreview(
          edge: "start" | "end",
          visibleNotes: readonly { readonly id: number }[],
        ): boolean {
          if (
            !isSlideshowActive ||
            visibleNotes.length === 0 ||
            previewKind === undefined ||
            previewKind === ""
          ) {
            return false;
          }

          const nextNoteIndex = edgeNoteIndex(edge, visibleNotes),
            nextNote = visibleNotes.at(nextNoteIndex),
            nextKind = edgePreviewKind(edge, previewKinds);

          if (
            !nextNote ||
            (nextNote.id === slideshowNoteId && nextKind === previewKind)
          ) {
            return false;
          }

          void navigate(
            allNotesUrl(`#slideshow/${nextNote.id}/preview/${nextKind}`),
            { replace: true },
          );

          return true;
        };

      return {
        clearSortParam: clearSortParameter,
        conditions,
        handleApplyTagFilter,
        handleChangeSlideshowIndex,
        handleClearFilters,
        handleClosePreview,
        handleCloseSlideshow,
        handleCollectionChange,
        handleConditionsChange,
        handleOpenPreview,
        handleResetView,
        handleSort,
        jumpPreview: doesJumpPreview,
        jumpToPreview,
        movePreview,
        openSlideshow,
        previewKind,
        rawCollection,
        slideshowActive: isSlideshowActive,
        slideshowNoteId,
        sortDirection,
        sortKey,
      };
    }
  };

export default useAllNotesRoute;
