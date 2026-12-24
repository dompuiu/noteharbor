import { type Location, MemoryRouter, useLocation } from "react-router-dom";
import { type Mock, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import { renderHook } from "@testing-library/react";
import useAllNotesRoute from "../../src/lib/use-all-notes-route";

interface SavedSort {
  readonly sortDirection: "asc" | "desc";
  readonly sortKey: string | undefined;
}

interface RouteSetupOptions {
  readonly initialEntry?: string;
  readonly previewKinds?: readonly string[];
  readonly savedSort?: SavedSort;
}

interface RouteResult {
  readonly current: {
    readonly location: Location;
    readonly route: {
      readonly clearSortParam: () => void;
      readonly conditions: readonly DomainTypes.FilterCondition[];
      readonly handleApplyTagFilter: (
        tagName: string,
        options?: { readonly replace?: boolean },
      ) => void;
      readonly handleChangeSlideshowIndex: (
        updater: number | ((current: number) => number),
        visibleNotes: readonly { readonly id: number }[],
      ) => void;
      readonly handleClearFilters: () => void;
      readonly handleClosePreview: (noteId: number) => void;
      readonly handleCloseSlideshow: () => void;
      readonly handleCollectionChange: (value: string) => void;
      readonly handleConditionsChange: (
        updater:
          | readonly DomainTypes.FilterCondition[]
          | ((
              current: readonly DomainTypes.FilterCondition[],
            ) => readonly DomainTypes.FilterCondition[]),
      ) => void;
      readonly handleOpenPreview: (noteId: number, kind: string) => void;
      readonly handleResetView: () => void;
      readonly handleSort: (key: string) => void;
      readonly jumpPreview: (
        edge: "start" | "end",
        visibleNotes: readonly { readonly id: number }[],
      ) => boolean;
      readonly jumpToPreview: (
        position: number,
        visibleNotes: readonly { readonly id: number }[],
      ) => void;
      readonly movePreview: (
        offset: number,
        visibleNotes: readonly { readonly id: number }[],
      ) => void;
      readonly openSlideshow: (noteId: number) => void;
      readonly previewKind: string | undefined;
      readonly rawCollection: number;
      readonly slideshowActive: boolean;
      readonly slideshowNoteId: number | undefined;
      readonly sortDirection: DomainTypes.SortDirection;
      readonly sortKey: string | undefined;
    };
  };
}

interface SetupResult {
  result: RouteResult;
  setSavedSort: Mock;
}

const FIRST_NOTE_ID = 10,
  SECOND_NOTE_ID = 20,
  THIRD_NOTE_ID = 30,
  COLLECTION_ID = 7,
  SORT_KEY = "catalog_number",
  WRAP_INDEX_STEP = 10,
  PREVIEW_STEPS_BACK = -2,
  FAR_PREVIEW_INDEX = 99,
  NEGATIVE_PREVIEW_INDEX = -5,
  notes = [
    { id: FIRST_NOTE_ID },
    { id: SECOND_NOTE_ID },
    { id: THIRD_NOTE_ID },
  ],
  makeSavedSortMock = function makeSavedSortMock(): Mock<
    (value: SavedSort) => void
  > {
    return vi.fn<(value: SavedSort) => void>();
  },
  makeWrapper = function makeWrapper(
    initialEntry: string,
  ): ({ children }: { readonly children: LockedReactNode }) => JSX.Element {
    return function wrapper({
      children,
    }: {
      readonly children: LockedReactNode;
    }): JSX.Element {
      return (
        <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>
      );
    };
  },
  defaultSetupOptions: {
    readonly initialEntry: string;
    readonly previewKinds: readonly string[];
    readonly savedSort: SavedSort;
  } = {
    initialEntry: "/all-notes",
    previewKinds: ["front", "back"],
    savedSort: { sortDirection: "asc", sortKey: undefined },
  },
  setup = function setup(options: RouteSetupOptions = {}): SetupResult {
    const { initialEntry, previewKinds, savedSort } = {
        ...defaultSetupOptions,
        ...options,
      },
      setSavedSort = makeSavedSortMock(),
      wrapper = makeWrapper(initialEntry),
      { result } = renderHook(
        () => {
          const returnValue = {
            location: useLocation(),
            route: useAllNotesRoute({ previewKinds, savedSort, setSavedSort }),
          };
          return returnValue;
        },
        { wrapper },
      );

    return { result, setSavedSort };
  },
  useAllNotesRouteSupport = {
    COLLECTION_ID,
    FAR_PREVIEW_INDEX,
    FIRST_NOTE_ID,
    NEGATIVE_PREVIEW_INDEX,
    PREVIEW_STEPS_BACK,
    SECOND_NOTE_ID,
    SORT_KEY,
    THIRD_NOTE_ID,
    WRAP_INDEX_STEP,
    notes,
    setup,
  };

export default useAllNotesRouteSupport;
