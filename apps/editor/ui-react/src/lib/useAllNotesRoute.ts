import { useMemo } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  addTagCondition,
  parseConditionsParam,
  serializeConditions,
} from "./noteView";
import { allNotesDefaultSortKey } from "./allNotesColumns";
import { validSortKeys } from "./tableColumns";
import type { FilterCondition, SortDirection } from "../types/domain";

interface SavedSort {
  sortKey: string | null;
  sortDirection: SortDirection;
}

interface UseAllNotesRouteOptions {
  previewKinds: string[];
  savedSort: SavedSort;
  setSavedSort: (sort: SavedSort) => void;
}

const slideshowHashPattern = /^#slideshow\/(\d+)(?:\/preview\/(front|back))?$/;

function normalizeSortKey(raw: string | null): string | null {
  if (raw === allNotesDefaultSortKey) {
    return allNotesDefaultSortKey;
  }

  return raw !== null && validSortKeys.has(raw) ? raw : null;
}

function parseSlideshowHash(
  hash: string | null,
): { noteId: number; previewKind: string | null } | null {
  const match = String(hash ?? "").match(slideshowHashPattern);

  if (!match) {
    return null;
  }

  return {
    noteId: Number.parseInt(match[1], 10),
    previewKind: match[2],
  };
}

// The All notes screen's URL: the filter chips, the collection scope, the sort
// and the slideshow hash. Every control writes here and the view is read back
// from it, so a reload or a shared link opens the same screen.
export function useAllNotesRoute({
  previewKinds,
  savedSort,
  setSavedSort,
}: UseAllNotesRouteOptions) {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const conditionsParam = searchParams.get("fc") ?? "";
  const conditions = useMemo<FilterCondition[]>(
    () => parseConditionsParam(conditionsParam),
    [conditionsParam],
  );
  const rawCollection = Number.parseInt(
    searchParams.get("collection") ?? "",
    10,
  );
  const routeSortKey = normalizeSortKey(searchParams.get("sort"));
  const hasRouteSort = searchParams.has("sort");
  const sortKey = hasRouteSort ? routeSortKey : savedSort.sortKey;
  const sortDirection: SortDirection = hasRouteSort
    ? routeSortKey && searchParams.get("dir") === "desc"
      ? "desc"
      : "asc"
    : savedSort.sortDirection;

  function allNotesUrl(hash = ""): {
    pathname: string;
    search: string;
    hash: string;
  } {
    return {
      pathname: location.pathname,
      search: location.search,
      hash,
    };
  }

  function updateParam(
    name: string,
    value: string | number | null | undefined,
  ) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);

        if (value == null || value === "") {
          next.delete(name);
        } else {
          next.set(name, String(value));
        }

        return next;
      },
      { replace: true },
    );
  }

  function handleConditionsChange(
    updater:
      | FilterCondition[]
      | ((current: FilterCondition[]) => FilterCondition[]),
  ) {
    setSearchParams(
      (current) => {
        const currentConditions = parseConditionsParam(current.get("fc") ?? "");
        const nextConditions =
          typeof updater === "function" ? updater(currentConditions) : updater;
        const next = new URLSearchParams(current);

        if (nextConditions.length) {
          next.set("fc", serializeConditions(nextConditions));
        } else {
          next.delete("fc");
        }

        return next;
      },
      { replace: true },
    );
  }

  function handleSort(key: string) {
    let nextSortKey: string | null = key;
    let nextSortDirection: SortDirection = "asc";

    if (sortKey === key) {
      if (sortDirection === "asc") {
        nextSortDirection = "desc";
      } else {
        nextSortKey = null;
      }
    }

    setSavedSort({ sortKey: nextSortKey, sortDirection: nextSortDirection });
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);

        if (nextSortKey === null) {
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
  }

  function handleClearFilters() {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete("collection");
        next.delete("fc");
        return next;
      },
      { replace: true },
    );
  }

  function clearSortParam() {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete("sort");
        next.delete("dir");
        return next;
      },
      { replace: true },
    );
  }

  function handleResetView() {
    setSavedSort({ sortKey: null, sortDirection: "asc" });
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
  }

  function handleCollectionChange(value: string) {
    updateParam("collection", value);
  }

  function handleApplyTagFilter(
    tagName: string,
    { replace = false }: { replace?: boolean } = {},
  ) {
    handleConditionsChange((current) =>
      addTagCondition(current, tagName, { replace }),
    );
  }

  // The slideshow hash names one note and, optionally, one page of its image
  // popover. Walking the room replaces the entry so Back returns to the list.
  const slideshowRoute = parseSlideshowHash(location.hash);
  const slideshowNoteId = slideshowRoute?.noteId ?? null;
  const previewKind = slideshowRoute?.previewKind ?? null;
  const slideshowActive = slideshowNoteId != null;

  function openSlideshow(noteId: number) {
    void navigate(allNotesUrl(`#slideshow/${noteId}`));
  }

  function handleCloseSlideshow() {
    void navigate(allNotesUrl(), { replace: true });
  }

  function handleChangeSlideshowIndex(
    updater: number | ((current: number) => number),
    visibleNotes: { id: number }[],
  ) {
    const slideshowIndex = slideshowNoteId
      ? visibleNotes.findIndex((note) => note.id === slideshowNoteId)
      : -1;

    if (!visibleNotes.length || slideshowIndex < 0) {
      return;
    }

    const resolvedIndex =
      typeof updater === "function" ? updater(slideshowIndex) : updater;
    const count = visibleNotes.length;
    const boundedIndex = ((resolvedIndex % count) + count) % count;
    const nextNote = visibleNotes.at(boundedIndex);

    if (nextNote) {
      void navigate(allNotesUrl(`#slideshow/${nextNote.id}`), {
        replace: true,
      });
    }
  }

  function handleOpenPreview(noteId: number, kind: string) {
    void navigate(allNotesUrl(`#slideshow/${noteId}/preview/${kind}`));
  }

  function handleClosePreview(noteId: number) {
    void navigate(allNotesUrl(`#slideshow/${noteId}`), { replace: true });
  }

  function movePreview(offset: number, visibleNotes: { id: number }[]) {
    const slideshowIndex = slideshowNoteId
      ? visibleNotes.findIndex((note) => note.id === slideshowNoteId)
      : -1;

    if (!slideshowActive || !visibleNotes.length || !previewKind) {
      return;
    }

    const direction = offset >= 0 ? 1 : -1;
    let nextNoteIndex = slideshowIndex;

    if (nextNoteIndex < 0) {
      return;
    }

    let nextItemIndex = previewKinds.indexOf(previewKind);

    if (nextItemIndex < 0) {
      nextItemIndex = direction > 0 ? -1 : previewKinds.length;
    }

    let remainingSteps = Math.abs(offset);

    while (remainingSteps > 0) {
      const candidateIndex = nextItemIndex + direction;

      if (candidateIndex >= 0 && candidateIndex < previewKinds.length) {
        nextItemIndex = candidateIndex;
        remainingSteps -= 1;
        continue;
      }

      nextNoteIndex =
        (nextNoteIndex + direction + visibleNotes.length) % visibleNotes.length;
      nextItemIndex = direction > 0 ? 0 : previewKinds.length - 1;
      remainingSteps -= 1;
    }

    void navigate(
      allNotesUrl(
        `#slideshow/${visibleNotes[nextNoteIndex].id}/preview/${previewKinds[nextItemIndex]}`,
      ),
      { replace: true },
    );
  }

  function jumpToPreview(position: number, visibleNotes: { id: number }[]) {
    if (!slideshowActive || !visibleNotes.length || !previewKind) {
      return;
    }

    const perNote = previewKinds.length;
    const target = Math.min(
      Math.max(position, 1),
      visibleNotes.length * perNote,
    );
    const nextNoteIndex = Math.floor((target - 1) / perNote);
    const nextItemIndex = (target - 1) % perNote;
    const nextNote = visibleNotes.at(nextNoteIndex);

    if (nextNote) {
      void navigate(
        allNotesUrl(
          `#slideshow/${nextNote.id}/preview/${previewKinds[nextItemIndex]}`,
        ),
        { replace: true },
      );
    }
  }

  function jumpPreview(
    edge: "start" | "end",
    visibleNotes: { id: number }[],
  ): boolean {
    if (!slideshowActive || !visibleNotes.length || !previewKind) {
      return false;
    }

    const atStart = edge === "start";
    const nextNoteIndex = atStart ? 0 : visibleNotes.length - 1;
    const nextKind = atStart
      ? previewKinds[0]
      : previewKinds[previewKinds.length - 1];
    const nextNote = visibleNotes.at(nextNoteIndex);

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
  }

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
