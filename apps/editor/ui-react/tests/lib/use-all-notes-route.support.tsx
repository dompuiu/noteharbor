import { type Location, MemoryRouter, useLocation } from "react-router-dom";
import { type Mock, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import { renderHook } from "@testing-library/react";
import useAllNotesRoute from "../../src/lib/use-all-notes-route";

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
  setup = function setup({
    initialEntry = "/all-notes",
    previewKinds = ["front", "back"],
    savedSort = { sortDirection: "asc" as const, sortKey: undefined },
  }: {
    readonly initialEntry?: string;
    readonly previewKinds?: readonly string[];
    readonly savedSort?: {
      readonly sortKey: string | undefined;
      readonly sortDirection: "asc" | "desc";
    };
  } = {}): {
    result: {
      current: {
        location: Location;
        route: {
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
        };
      };
    };
    setSavedSort: Mock;
  } {
    const setSavedSort =
        vi.fn<
          (value: {
            readonly sortDirection: "asc" | "desc";
            readonly sortKey: string | undefined;
          }) => void
        >(),
      wrapper = ({
        children,
      }: {
        readonly children: LockedReactNode;
      }): JSX.Element => {
        const returnValue = (
          <MemoryRouter initialEntries={[initialEntry]}>
            {children}
          </MemoryRouter>
        );
        return returnValue;
      },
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
