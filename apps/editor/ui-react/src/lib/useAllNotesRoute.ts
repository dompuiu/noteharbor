import type { FilterCondition, SortDirection } from "../types/domain";
import {
  addTagCondition,
  parseConditionsParam,
  serializeConditions,
} from "./noteView";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { allNotesDefaultSortKey } from "./allNotesColumns";
import { useMemo } from "react";
import { validSortKeys } from "./tableColumns";

interface SavedSort {
  sortKey: string | undefined;
  sortDirection: SortDirection;
}

interface UseAllNotesRouteOptions {
  previewKinds: string[];
  savedSort: SavedSort;
  setSavedSort: (sort: SavedSort) => void;
}

let slideshowHashPattern = /^#slideshow\/(\d+)(?:\/preview\/(front|back))?$/,
  normalizeSortKey = function normalizeSortKey(
    raw: string | undefined,
  ): string | undefined {
    if (raw === allNotesDefaultSortKey) {
      return allNotesDefaultSortKey;
    }

    if (raw != undefined && validSortKeys.has(raw)) {
      return raw;
    }
    return undefined;
  },
  parseSlideshowHash = function parseSlideshowHash(
    hash: string | undefined,
  ): { noteId: number; previewKind: string | undefined } | undefined {
    const match = slideshowHashPattern.exec(String(hash ?? ""));

    if (!match) {
      return undefined;
    }

    return {
      noteId: Number.parseInt(match[1], 10),
      previewKind: match[2],
    };
  };

// The All notes screen's URL: the filter chips, the collection scope, the sort
// And the slideshow hash. Every control writes here and the view is read back
// From it, so a reload or a shared link opens the same screen.
export const useAllNotesRoute = function useAllNotesRoute({
  previewKinds,
  savedSort,
  setSavedSort,
}: UseAllNotesRouteOptions) {
  const location = useLocation(),
    navigate = useNavigate(),
    [searchParams, setSearchParams] = useSearchParams(),
    conditionsParam = searchParams.get("fc") ?? "",
    conditions = useMemo<FilterCondition[]>(
      () => parseConditionsParam(conditionsParam),
      [conditionsParam],
    ),
    rawCollection = Number.parseInt(searchParams.get("collection") ?? "", 10),
    routeSortKey = normalizeSortKey(searchParams.get("sort") ?? undefined),
    hasRouteSort = searchParams.has("sort");
  let sortKey,
    sortDirection: SortDirection,
    allNotesUrl,
    updateParam,
    handleConditionsChange,
    handleSort,
    handleClearFilters,
    clearSortParam,
    handleResetView,
    handleCollectionChange,
    handleApplyTagFilter;
  if (hasRouteSort) {
    sortKey = routeSortKey;
  } else {
    sortKey = savedSort.sortKey;
  }

  if (hasRouteSort) {
    if (routeSortKey && searchParams.get("dir") === "desc") {
      sortDirection = "desc";
    } else {
      sortDirection = "asc";
    }
  } else {
    sortDirection = savedSort.sortDirection;
  }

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
  };
  updateParam = function updateParam(
    name: string,
    value: string | number | undefined,
  ) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);

        if (value == undefined || value === "") {
          next.delete(name);
        } else {
          next.set(name, String(value));
        }

        return next;
      },
      { replace: true },
    );
  };
  handleConditionsChange = function handleConditionsChange(
    updater:
      | FilterCondition[]
      | ((current: FilterCondition[]) => FilterCondition[]),
  ) {
    setSearchParams(
      (current) => {
        const currentConditions = parseConditionsParam(current.get("fc") ?? "");
        let nextConditions, next;
        if (typeof updater === "function") {
          nextConditions = updater(currentConditions);
        } else {
          nextConditions = updater;
        }

        next = new URLSearchParams(current);

        if (nextConditions.length > 0) {
          next.set("fc", serializeConditions(nextConditions));
        } else {
          next.delete("fc");
        }

        return next;
      },
      { replace: true },
    );
  };
  handleSort = function handleSort(key: string) {
    let nextSortKey: string | undefined = key,
      nextSortDirection: SortDirection = "asc";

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
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);

        if (nextSortKey == undefined) {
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
  };
  handleClearFilters = function handleClearFilters() {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete("collection");
        next.delete("fc");
        return next;
      },
      { replace: true },
    );
  };
  clearSortParam = function clearSortParam() {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete("sort");
        next.delete("dir");
        return next;
      },
      { replace: true },
    );
  };
  handleResetView = function handleResetView() {
    setSavedSort({ sortDirection: "asc", sortKey: undefined });
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete("collection");
        next.delete("fc");
        next.delete("sort");
        next.delete("dir");
        return next;
      },
      { replace: true },
    );
  };
  handleCollectionChange = function handleCollectionChange(value: string) {
    updateParam("collection", value);
  };
  handleApplyTagFilter = function handleApplyTagFilter(
    tagName: string,
    { replace = false }: { replace?: boolean } = {},
  ) {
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
      slideshowActive = slideshowNoteId != undefined;

    let openSlideshow = function openSlideshow(noteId: number) {
        void navigate(allNotesUrl(`#slideshow/${noteId}`));
      },
      handleCloseSlideshow = function handleCloseSlideshow() {
        void navigate(allNotesUrl(), { replace: true });
      },
      handleChangeSlideshowIndex = function handleChangeSlideshowIndex(
        updater: number | ((current: number) => number),
        visibleNotes: { id: number }[],
      ) {
        let slideshowIndex;
        if (slideshowNoteId) {
          slideshowIndex = visibleNotes.findIndex(
            (note) => note.id === slideshowNoteId,
          );
        } else {
          slideshowIndex = -1;
        }

        if (visibleNotes.length === 0 || slideshowIndex < 0) {
          return;
        }

        {
          let resolvedIndex, count, boundedIndex, nextNote;
          if (typeof updater === "function") {
            resolvedIndex = updater(slideshowIndex);
          } else {
            resolvedIndex = updater;
          }

          count = visibleNotes.length;
          boundedIndex = ((resolvedIndex % count) + count) % count;
          nextNote = visibleNotes.at(boundedIndex);

          if (nextNote) {
            void navigate(allNotesUrl(`#slideshow/${nextNote.id}`), {
              replace: true,
            });
          }
        }
      },
      handleOpenPreview = function handleOpenPreview(
        noteId: number,
        kind: string,
      ) {
        void navigate(allNotesUrl(`#slideshow/${noteId}/preview/${kind}`));
      },
      handleClosePreview = function handleClosePreview(noteId: number) {
        void navigate(allNotesUrl(`#slideshow/${noteId}`), { replace: true });
      },
      movePreview = function movePreview(
        offset: number,
        visibleNotes: { id: number }[],
      ) {
        let slideshowIndex;
        if (slideshowNoteId) {
          slideshowIndex = visibleNotes.findIndex(
            (note) => note.id === slideshowNoteId,
          );
        } else {
          slideshowIndex = -1;
        }

        if (!slideshowActive || visibleNotes.length === 0 || !previewKind) {
          return;
        }

        {
          let direction, nextNoteIndex;
          if (offset >= 0) {
            direction = 1;
          } else {
            direction = -1;
          }

          nextNoteIndex = slideshowIndex;

          if (nextNoteIndex < 0) {
            return;
          }

          {
            let nextItemIndex = previewKinds.indexOf(previewKind);

            if (nextItemIndex < 0) {
              if (direction > 0) {
                nextItemIndex = -1;
              } else {
                nextItemIndex = previewKinds.length;
              }
            }

            {
              let remainingSteps = Math.abs(offset);

              while (remainingSteps > 0) {
                const candidateIndex = nextItemIndex + direction;

                if (
                  candidateIndex >= 0 &&
                  candidateIndex < previewKinds.length
                ) {
                  nextItemIndex = candidateIndex;
                  remainingSteps -= 1;
                  continue;
                }

                nextNoteIndex =
                  (nextNoteIndex + direction + visibleNotes.length) %
                  visibleNotes.length;
                if (direction > 0) {
                  nextItemIndex = 0;
                } else {
                  nextItemIndex = previewKinds.length - 1;
                }

                remainingSteps -= 1;
              }
            }

            void navigate(
              allNotesUrl(
                `#slideshow/${visibleNotes[nextNoteIndex].id}/preview/${previewKinds[nextItemIndex]}`,
              ),
              { replace: true },
            );
          }
        }
      },
      jumpToPreview = function jumpToPreview(
        position: number,
        visibleNotes: { id: number }[],
      ) {
        if (!slideshowActive || visibleNotes.length === 0 || !previewKind) {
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
      jumpPreview = function jumpPreview(
        edge: "start" | "end",
        visibleNotes: { id: number }[],
      ): boolean {
        if (!slideshowActive || visibleNotes.length === 0 || !previewKind) {
          return false;
        }

        const atStart = edge === "start";
        let nextNoteIndex, nextKind, nextNote;
        if (atStart) {
          nextNoteIndex = 0;
        } else {
          nextNoteIndex = visibleNotes.length - 1;
        }

        if (atStart) {
          nextKind = previewKinds[0];
        } else {
          nextKind = previewKinds.at(-1);
        }

        nextNote = visibleNotes.at(nextNoteIndex);

        if (!nextNote) {
          return false;
        }

        if (nextNote.id === slideshowNoteId && nextKind === previewKind) {
          return false;
        }

        void navigate(
          allNotesUrl(`#slideshow/${nextNote.id}/preview/${nextKind}`),
          {
            replace: true,
          },
        );

        return true;
      };

    return {
      clearSortParam,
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
      jumpPreview,
      jumpToPreview,
      movePreview,
      openSlideshow,
      previewKind,
      rawCollection,
      slideshowActive,
      slideshowNoteId,
      sortDirection,
      sortKey,
    };
  }
};
