import { type Location, MemoryRouter, useLocation } from "react-router-dom";
import { type Mock, describe, expect, test, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import useAllNotesRoute from "../../src/lib/use-all-notes-route";

interface AllNotesRouteResultView {
  readonly current: {
    readonly location: {
      readonly hash: string;
      readonly search: string;
    };
    readonly route: {
      readonly clearSortParam: () => void;
      readonly conditions: readonly DomainTypes.FilterCondition[];
      readonly handleApplyTagFilter: (
        tagName: string,
        options?: { readonly replace?: boolean },
      ) => void;
      readonly handleClearFilters: () => void;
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
      readonly openSlideshow: (noteId: number) => void;
      readonly previewKind: string | undefined;
      readonly slideshowActive: boolean;
      readonly slideshowNoteId: number | undefined;
    };
  };
}

interface JumpOutcome {
  readonly edge: "end" | "start";
  readonly expectedHash?: string;
  readonly expectedMoved: boolean;
  readonly notes: readonly { readonly id: number }[];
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
  changeCollectionAndExpectSearchIncludes =
    function changeCollectionAndExpectSearchIncludes(
      result: AllNotesRouteResultView,
      value: string,
      expectedParts: readonly string[],
    ): void {
      act(() => {
        result.current.route.handleCollectionChange(value);
      });

      for (const part of expectedParts) {
        expect(result.current.location.search).toContain(part);
      }
    },
  sortRouteAndExpectSearchIncludes = function sortRouteAndExpectSearchIncludes(
    result: AllNotesRouteResultView,
    expectedParts: readonly string[],
  ): void {
    act(() => {
      result.current.route.handleSort(SORT_KEY);
    });

    for (const part of expectedParts) {
      expect(result.current.location.search).toContain(part);
    }
  },
  sortRouteAndExpectSearchExcludes = function sortRouteAndExpectSearchExcludes(
    result: AllNotesRouteResultView,
    excludedParts: readonly string[],
  ): void {
    act(() => {
      result.current.route.handleSort(SORT_KEY);
    });

    for (const part of excludedParts) {
      expect(result.current.location.search).not.toContain(part);
    }
  },
  replaceTagFilterAndExpectValues = function replaceTagFilterAndExpectValues(
    result: AllNotesRouteResultView,
    tagName: string,
    expectedValues: readonly string[],
  ): void {
    act(() => {
      result.current.route.handleApplyTagFilter(tagName, { replace: true });
    });

    expect(
      result.current.route.conditions.map((condition) => condition.value),
    ).toStrictEqual(expectedValues);
  },
  appendTagFilterAndExpectValues = function appendTagFilterAndExpectValues(
    result: AllNotesRouteResultView,
    tagName: string,
    expectedValues: readonly string[],
  ): void {
    act(() => {
      result.current.route.handleApplyTagFilter(tagName);
    });

    expect(
      result.current.route.conditions.map((condition) => condition.value),
    ).toStrictEqual(expectedValues);
  },
  changeConditionsAndExpectFirstValue =
    function changeConditionsAndExpectFirstValue(
      result: AllNotesRouteResultView,
      value: string,
    ): void {
      const condition: DomainTypes.FilterCondition = {
        field: "denomination",
        id: "a",
        negated: false,
        value,
      };

      act(() => {
        result.current.route.handleConditionsChange([condition]);
      });

      expect(result.current.route.conditions[0].value).toBe(value);
    },
  clearConditionsAndExpectSearchExcluded =
    function clearConditionsAndExpectSearchExcluded(
      result: AllNotesRouteResultView,
      excludedPart: string,
    ): void {
      act(() => {
        result.current.route.handleConditionsChange([]);
      });

      expect(result.current.location.search).not.toContain(excludedPart);
    },
  clearSortAndExpectSearchExcluded = function clearSortAndExpectSearchExcluded(
    result: AllNotesRouteResultView,
    excludedPart: string,
  ): void {
    act(() => {
      result.current.route.clearSortParam();
    });

    expect(result.current.location.search).not.toContain(excludedPart);
  },
  clearFiltersAndExpectSearchExcluded =
    function clearFiltersAndExpectSearchExcluded(
      result: AllNotesRouteResultView,
      excludedPart: string,
    ): void {
      act(() => {
        result.current.route.handleClearFilters();
      });

      expect(result.current.location.search).not.toContain(excludedPart);
    },
  resetViewAndExpectSavedSort = function resetViewAndExpectSavedSort(
    result: AllNotesRouteResultView,
    setSavedSort: unknown,
  ): void {
    act(() => {
      result.current.route.handleResetView();
    });

    expect(setSavedSort).toHaveBeenCalledWith({
      sortDirection: "asc",
      sortKey: undefined,
    });
  },
  openSlideshowAndExpectState = function openSlideshowAndExpectState(
    result: AllNotesRouteResultView,
    noteId: number,
    expectedHash: string,
  ): void {
    act(() => {
      result.current.route.openSlideshow(noteId);
    });

    expect(result.current.location.hash).toBe(expectedHash);
    expect(result.current.route.slideshowActive).toBe(true);
    expect(result.current.route.slideshowNoteId).toBe(noteId);
    expect(result.current.route.previewKind).toBeUndefined();
  },
  closeSlideshowAndExpectEmptyHash = function closeSlideshowAndExpectEmptyHash(
    result: AllNotesRouteResultView,
  ): void {
    act(() => {
      result.current.route.handleCloseSlideshow();
    });

    expect(result.current.location.hash).toBe("");
  },
  expectJumpPreviewOutcome = function expectJumpPreviewOutcome(
    result: AllNotesRouteResultView,
    outcome: JumpOutcome,
  ): void {
    let isMoved = false;

    act(() => {
      isMoved = result.current.route.jumpPreview(outcome.edge, outcome.notes);
    });

    expect(isMoved).toBe(outcome.expectedMoved);

    if (outcome.expectedHash !== undefined && outcome.expectedHash !== "") {
      expect(result.current.location.hash).toBe(outcome.expectedHash);
    }
  },
  expectJumpPreviewAfterOpen = function expectJumpPreviewAfterOpen(
    result: AllNotesRouteResultView,
    open: { readonly kind: "back" | "front"; readonly noteId: number },
    outcome: JumpOutcome,
  ): void {
    act(() => {
      result.current.route.handleOpenPreview(open.noteId, open.kind);
    });

    expectJumpPreviewOutcome(result, outcome);
  };

describe("useAllNotesRoute filters and sort", () => {
  test("reads collection, conditions, and route sort from the URL", () => {
    expect.hasAssertions();

    const { result } = setup({
      initialEntry:
        "/all-notes?collection=7&fc=denomination%3A20%20lei&sort=catalog_number&dir=desc",
    });

    expect(result.current.route.rawCollection).toBe(COLLECTION_ID);
    expect(result.current.route.conditions).toHaveLength(1);
    expect(result.current.route.conditions[0].value).toBe("20 lei");
    expect(result.current.route.sortKey).toBe("catalog_number");
    expect(result.current.route.sortDirection).toBe("desc");
  });

  test("falls back to saved sort when the URL has none", () => {
    expect.hasAssertions();

    const { result } = setup({
      initialEntry: "/all-notes?collection=7",
      savedSort: { sortDirection: "desc", sortKey: "owned" },
    });

    expect(result.current.route.sortKey).toBe("owned");
    expect(result.current.route.sortDirection).toBe("desc");
  });

  test("normalizes an unknown route sort and clears collection when empty", () => {
    expect.hasAssertions();

    const { result } = setup({
      initialEntry: "/all-notes?collection=7&sort=not-a-column",
      savedSort: { sortDirection: "desc", sortKey: "owned" },
    });

    expect(result.current.route.sortKey).toBeUndefined();
    expect(result.current.route.sortDirection).toBe("asc");

    changeCollectionAndExpectSearchIncludes(result, "", ["?sort=not-a-column"]);
    changeCollectionAndExpectSearchIncludes(result, "3", ["collection=3"]);
    sortRouteAndExpectSearchIncludes(result, [
      "sort=catalog_number",
      "dir=asc",
    ]);
    sortRouteAndExpectSearchIncludes(result, ["dir=desc"]);
    sortRouteAndExpectSearchExcludes(result, ["sort=", "dir="]);
  });

  test("updates conditions, applies tag filters, clears and resets the view", () => {
    expect.hasAssertions();

    const { result, setSavedSort } = setup({
      initialEntry:
        "/all-notes?collection=4&fc=denomination%3A20&sort=grade&dir=desc",
    });

    replaceTagFilterAndExpectValues(result, "silver", ["20", "silver"]);
    changeConditionsAndExpectFirstValue(result, "1");
    appendTagFilterAndExpectValues(result, "proof", ["1", "proof"]);
    clearConditionsAndExpectSearchExcluded(result, "fc=");
    clearSortAndExpectSearchExcluded(result, "sort");
    clearFiltersAndExpectSearchExcluded(result, "collection");
    resetViewAndExpectSavedSort(result, setSavedSort);

    expect(result.current.location.search).toBe("");
  });
});

describe("useAllNotesRoute slideshow and previews", () => {
  test("opens, indexes, and closes the slideshow", () => {
    expect.hasAssertions();

    const { result } = setup();

    openSlideshowAndExpectState(result, SECOND_NOTE_ID, "#slideshow/20");

    act(() => {
      result.current.route.handleChangeSlideshowIndex(
        (current) => current + 1,
        notes,
      );
    });

    expect(result.current.location.hash).toBe("#slideshow/30");

    act(() => {
      result.current.route.handleChangeSlideshowIndex(
        (current) => current - WRAP_INDEX_STEP,
        notes,
      );
    });

    expect(result.current.location.hash).toBe("#slideshow/20");

    act(() => {
      result.current.route.handleChangeSlideshowIndex(0, []);
    });

    expect(result.current.location.hash).toBe("#slideshow/20");

    closeSlideshowAndExpectEmptyHash(result);
  });

  test("opens and closes a preview page", () => {
    expect.hasAssertions();

    const { result } = setup({ initialEntry: "/all-notes#slideshow/20" });

    act(() => {
      result.current.route.handleOpenPreview(SECOND_NOTE_ID, "back");
    });

    expect(result.current.location.hash).toBe("#slideshow/20/preview/back");
    expect(result.current.route.previewKind).toBe("back");

    act(() => {
      result.current.route.handleClosePreview(SECOND_NOTE_ID);
    });

    expect(result.current.location.hash).toBe("#slideshow/20");
  });

  test("moving a preview wraps across pages and notes, and ignores no-ops", () => {
    expect.hasAssertions();

    const { result } = setup({
      initialEntry: "/all-notes#slideshow/20/preview/front",
      previewKinds: ["front", "back"],
    });

    act(() => {
      result.current.route.movePreview(1, notes);
    });

    expect(result.current.location.hash).toBe("#slideshow/20/preview/back");

    act(() => {
      result.current.route.movePreview(1, notes);
    });

    expect(result.current.location.hash).toBe("#slideshow/30/preview/front");

    act(() => {
      result.current.route.movePreview(PREVIEW_STEPS_BACK, notes);
    });

    expect(result.current.location.hash).toBe("#slideshow/20/preview/front");

    act(() => {
      result.current.route.movePreview(1, [{ id: 99 }]);
    });

    expect(result.current.location.hash).toBe("#slideshow/20/preview/front");
  });

  test("moving a preview handles an unknown preview kind and a missing note", () => {
    expect.hasAssertions();

    const { result } = setup({
      initialEntry: "/all-notes#slideshow/20/preview/back",
      previewKinds: ["front"],
    });

    act(() => {
      result.current.route.movePreview(1, notes);
    });

    expect(result.current.location.hash).toBe("#slideshow/20/preview/front");

    act(() => {
      result.current.route.movePreview(-1, notes);
    });

    expect(result.current.location.hash).toBe("#slideshow/10/preview/front");
  });

  test("preview actions return early when no preview is open", () => {
    expect.hasAssertions();

    const { result } = setup({});

    act(() => {
      result.current.route.movePreview(1, notes);
    });
    act(() => {
      result.current.route.jumpToPreview(1, notes);
    });
    let isMoved = true;
    act(() => {
      isMoved = result.current.route.jumpPreview("start", notes);
    });

    expect(isMoved).toBe(false);
    expect(result.current.location.hash).toBe("");
  });

  test("jumps to a preview position clamped to the available pages", () => {
    expect.hasAssertions();

    const { result } = setup({
      initialEntry: "/all-notes#slideshow/20/preview/front",
      previewKinds: ["front", "back"],
    });

    act(() => {
      result.current.route.jumpToPreview(FAR_PREVIEW_INDEX, notes);
    });

    expect(result.current.location.hash).toBe("#slideshow/30/preview/back");

    act(() => {
      result.current.route.jumpToPreview(NEGATIVE_PREVIEW_INDEX, notes);
    });

    expect(result.current.location.hash).toBe("#slideshow/10/preview/front");
  });

  test("jumps a preview to the start or end and reports whether it moved", () => {
    expect.hasAssertions();

    const { result } = setup({
      initialEntry: "/all-notes#slideshow/20/preview/back",
      previewKinds: ["front", "back"],
    });

    let isMoved = false;
    act(() => {
      isMoved = result.current.route.jumpPreview("start", notes);
    });

    expect(isMoved).toBe(true);
    expect(result.current.location.hash).toBe("#slideshow/10/preview/front");

    expectJumpPreviewAfterOpen(
      result,
      { kind: "back", noteId: SECOND_NOTE_ID },
      {
        edge: "end",
        expectedHash: "#slideshow/30/preview/back",
        expectedMoved: true,
        notes,
      },
    );
    expectJumpPreviewAfterOpen(
      result,
      { kind: "front", noteId: FIRST_NOTE_ID },
      {
        edge: "start",
        expectedHash: "#slideshow/10/preview/front",
        expectedMoved: false,
        notes,
      },
    );
    expectJumpPreviewAfterOpen(
      result,
      { kind: "back", noteId: THIRD_NOTE_ID },
      { edge: "end", expectedMoved: false, notes },
    );
    expectJumpPreviewOutcome(result, {
      edge: "end",
      expectedMoved: true,
      notes: [{ id: 99 }],
    });
  });
});
