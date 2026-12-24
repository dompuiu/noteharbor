import { type Mock, describe, expect, test, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import tableRouteModule, { type TableRoute } from "../../src/lib/table-route";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import useTableSlideshow from "../../src/lib/use-table-slideshow";

interface TableSlideshowOptions {
  readonly collectionId: number;
  readonly conditions: never[];
  readonly currentRoute: TableRoute;
  readonly focusRestoreNoteIdRef: { current: undefined };
  readonly loading: boolean;
  readonly navigate: Mock;
  readonly notes: DomainTypes.Note[];
  readonly orderedNotes: DomainTypes.Note[];
  readonly pathname: string;
  readonly resetColumnScroll: Mock;
  readonly setActiveNoteId: Mock;
  readonly sortDirection: "asc";
  readonly sortKey: undefined;
}

interface TableSlideshowSetup {
  readonly navigate: Mock;
  readonly options: TableSlideshowOptions;
  readonly rerender: (properties?: {
    readonly currentRoute: TableRoute;
  }) => void;
  readonly result: { readonly current: ReturnType<typeof useTableSlideshow> };
  readonly unmount: () => void;
}

interface SlideshowResultView {
  readonly current: {
    readonly changeSlideshowIndex: (
      updater: number | ((currentIndex: number) => number),
    ) => void;
    readonly closePreview: (noteId: number) => void;
    readonly jumpPreview: (edge: "start" | "end") => boolean;
    readonly jumpToPreview: (position: number) => void;
    readonly movePreview: (offset: number) => void;
    readonly openPreview: (noteId: number, previewKind: string) => void;
    readonly openSlideshow: (startId?: number) => void;
  };
}

interface SlideshowActionsContext {
  readonly navigate: () => unknown;
  readonly result: SlideshowResultView;
}

const { emptyTableRoute } = tableRouteModule,
  { makeNote } = fixturesModule,
  notes: DomainTypes.Note[] = [
    makeNote({ display_order: 1, id: 1 }),
    makeNote({ display_order: 2, id: 2 }),
  ],
  route = function route(
    overrides: Readonly<Partial<TableRoute>> = {},
  ): TableRoute {
    return { ...emptyTableRoute(), ...overrides };
  },
  createSlideshowOptions = function createSlideshowOptions(
    initialRoute: TableRoute,
  ): TableSlideshowOptions {
    return {
      collectionId: 1,
      conditions: [],
      currentRoute: initialRoute,
      focusRestoreNoteIdRef: { current: undefined },
      loading: false,
      navigate: vi.fn(),
      notes,
      orderedNotes: notes,
      pathname: "/catalog/collections/1/view",
      resetColumnScroll: vi.fn(),
      setActiveNoteId: vi.fn(),
      sortDirection: "asc",
      sortKey: undefined,
    };
  },
  setup = function setup(initialRoute: TableRoute): TableSlideshowSetup {
    const options = createSlideshowOptions(initialRoute),
      { result, rerender, unmount } = renderHook(
        (properties: { readonly currentRoute: TableRoute }) => {
          const returnValue = useTableSlideshow({
            ...options,
            currentRoute: properties.currentRoute,
          });
          return returnValue;
        },
        { initialProps: { currentRoute: initialRoute } },
      );
    return { navigate: options.navigate, options, rerender, result, unmount };
  },
  runInactiveOpenActions = function runInactiveOpenActions({
    result,
  }: {
    readonly result: SlideshowResultView;
  }): void {
    act(() => {
      result.current.openSlideshow();
    });
    act(() => {
      result.current.changeSlideshowIndex(1);
    });
    act(() => {
      result.current.openPreview(1, "unknown");
    });
  },
  runInactivePreviewActions = function runInactivePreviewActions({
    result,
  }: {
    readonly result: SlideshowResultView;
  }): void {
    act(() => {
      result.current.movePreview(1);
    });
    act(() => {
      result.current.jumpToPreview(1);
    });
  },
  verifyReturnsEarlyFromNavigationAndPreview =
    function verifyReturnsEarlyFromNavigationAndPreview(): void {
      const { result, navigate } = setup(route());

      runInactiveOpenActions({ result });
      runInactivePreviewActions({ result });

      expect(result.current.jumpPreview("start")).toBe(false);
      expect(navigate).not.toHaveBeenCalled();
    },
  verifyPreviewMoveAndOpen = function verifyPreviewMoveAndOpen({
    navigate,
    result,
  }: SlideshowActionsContext): void {
    act(() => {
      result.current.movePreview(1);
    });

    expect(navigate).toHaveBeenCalled();

    act(() => {
      result.current.openSlideshow(2);
    });

    expect(navigate).toHaveBeenLastCalledWith(
      expect.stringContaining("#slideshow/2"),
      { replace: false },
    );
  },
  verifyPreviewClose = function verifyPreviewClose({
    navigate,
    result,
  }: SlideshowActionsContext): void {
    act(() => {
      result.current.closePreview(2);
    });

    expect(navigate).toHaveBeenLastCalledWith(
      expect.stringContaining("#slideshow/2"),
      { replace: true },
    );
  },
  verifyMovesPreviewsAcrossNotesAndWraps =
    function verifyMovesPreviewsAcrossNotesAndWraps(): void {
      const { result, navigate } = setup(
        route({ kind: "slideshow", noteId: 1, previewKind: "side" }),
      );
      navigate.mockClear();

      verifyPreviewMoveAndOpen({ navigate, result });
      verifyPreviewClose({ navigate, result });
    };

describe("useTableSlideshow route guards 1", () => {
  test("returns early from navigation and preview helpers when inactive", () => {
    expect.hasAssertions();

    verifyReturnsEarlyFromNavigationAndPreview();
  });

  test("repairs a create route whose reference disappeared", () => {
    expect.hasAssertions();

    const { navigate } = setup(
      route({ afterId: 999, beforeId: undefined, kind: "create" }),
    );

    expect(navigate).toHaveBeenCalledWith("/catalog/collections/1/view#new", {
      replace: true,
    });
  });
});

describe("useTableSlideshow route guards 2", () => {
  test("drops an invalid preview kind from a slideshow route", () => {
    expect.hasAssertions();

    const { navigate } = setup(
      route({ kind: "slideshow", noteId: 1, previewKind: "side" }),
    );

    expect(navigate).toHaveBeenCalledWith(
      "/catalog/collections/1/view#slideshow/1",
      { replace: true },
    );
  });
});

describe("useTableSlideshow route guards 3", () => {
  test("ignores preview moves when the route note is not in the slideshow", () => {
    expect.hasAssertions();

    const { result, navigate } = setup(
      route({ kind: "slideshow", noteId: 999, previewKind: "front" }),
    );

    navigate.mockClear();
    act(() => {
      result.current.movePreview(1);
    });

    expect(navigate).not.toHaveBeenCalled();
  });
});

describe("useTableSlideshow route guards 4", () => {
  test("moves previews across notes and wraps to the other side", () => {
    expect.hasAssertions();

    verifyMovesPreviewsAcrossNotesAndWraps();
  });
});
