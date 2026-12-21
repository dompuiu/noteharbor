import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import tableRouteModule, { type TableRoute } from "../../src/lib/table-route";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import useTableSlideshow from "../../src/lib/use-table-slideshow";

const { emptyTableRoute } = tableRouteModule,
  { makeNote } = fixturesModule,
  notes: DomainTypes.Note[] = [
    makeNote({ display_order: 1, id: 1 }),
    makeNote({ display_order: 2, id: 2 }),
  ],
  route = function route(overrides: Partial<TableRoute> = {}): TableRoute {
    return { ...emptyTableRoute(), ...overrides };
  },
  setup = function setup(
    initialRoute: TableRoute,
    overrides: Record<string, unknown> = {},
  ) {
    const navigate = vi.fn(),
      options = {
        collectionId: 1,
        conditions: [],
        currentRoute: initialRoute,
        focusRestoreNoteIdRef: { current: undefined },
        loading: false,
        navigate,
        notes,
        orderedNotes: notes,
        pathname: "/catalog/collections/1/view",
        resetColumnScroll: vi.fn(),
        setActiveNoteId: vi.fn(),
        sortDirection: "asc" as const,
        sortKey: undefined,
        ...overrides,
      },
      { result, rerender, unmount } = renderHook(
        (properties: { currentRoute: TableRoute }) =>
          useTableSlideshow({
            ...options,
            currentRoute: properties.currentRoute,
          }),
        { initialProps: { currentRoute: initialRoute } },
      );
    return { navigate, options, rerender, result, unmount };
  };

describe("useTableSlideshow route guards", () => {
  test("returns early from navigation and preview helpers when inactive", () => {
    expect.hasAssertions();

    const table = setup(route()),
      { result, navigate } = table;

    act(() => result.current.openSlideshow());
    act(() => result.current.changeSlideshowIndex(1));
    act(() => result.current.openPreview(1, "unknown"));
    act(() => result.current.movePreview(1));
    act(() => result.current.jumpToPreview(1));

    expect(result.current.jumpPreview("start")).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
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

  test("ignores preview moves when the route note is not in the slideshow", () => {
    expect.hasAssertions();

    const { result, navigate } = setup(
      route({ kind: "slideshow", noteId: 999, previewKind: "front" }),
    );

    navigate.mockClear();
    act(() => result.current.movePreview(1));

    expect(navigate).not.toHaveBeenCalled();
  });

  test("moves previews across notes and wraps to the other side", () => {
    expect.hasAssertions();

    const { result, navigate } = setup(
      route({ kind: "slideshow", noteId: 1, previewKind: "side" }),
    );
    navigate.mockClear();

    act(() => result.current.movePreview(1));

    expect(navigate).toHaveBeenCalled();

    act(() => result.current.openSlideshow(2));

    expect(navigate).toHaveBeenLastCalledWith(
      expect.stringContaining("#slideshow/2"),
      { replace: false },
    );

    act(() => result.current.closePreview(2));

    expect(navigate).toHaveBeenLastCalledWith(
      expect.stringContaining("#slideshow/2"),
      { replace: true },
    );
  });
});
