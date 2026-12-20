import { MemoryRouter, useLocation } from "react-router-dom";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { ReactNode } from "react";
import { useAllNotesRoute } from "./useAllNotesRoute";

const FIRST_NOTE_ID = 10,
  SECOND_NOTE_ID = 20,
  THIRD_NOTE_ID = 30,
  COLLECTION_ID = 7,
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
    initialEntry?: string;
    previewKinds?: string[];
    savedSort?: {
      sortKey: string | undefined;
      sortDirection: "asc" | "desc";
    };
  } = {}) {
    const setSavedSort = vi.fn(),
      wrapper = ({ children }: { children: ReactNode }) => (
        <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>
      ),
      { result } = renderHook(
        () => ({
          location: useLocation(),
          route: useAllNotesRoute({ previewKinds, savedSort, setSavedSort }),
        }),
        { wrapper },
      );
    return { result, setSavedSort };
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

    act(() => result.current.route.handleCollectionChange(""));

    expect(result.current.location.search).toBe("?sort=not-a-column");

    act(() => result.current.route.handleCollectionChange("3"));

    expect(result.current.location.search).toContain("collection=3");

    act(() => result.current.route.handleSort("catalog_number"));

    expect(result.current.location.search).toContain("sort=catalog_number");
    expect(result.current.location.search).toContain("dir=asc");

    act(() => result.current.route.handleSort("catalog_number"));

    expect(result.current.location.search).toContain("dir=desc");

    act(() => result.current.route.handleSort("catalog_number"));

    expect(result.current.location.search).not.toContain("sort=");
    expect(result.current.location.search).not.toContain("dir=");
  });

  test("updates conditions, applies tag filters, clears and resets the view", () => {
    expect.hasAssertions();

    const { result, setSavedSort } = setup({
      initialEntry:
        "/all-notes?collection=4&fc=denomination%3A20&sort=grade&dir=desc",
    });

    act(() =>
      result.current.route.handleApplyTagFilter("silver", { replace: true }),
    );

    expect(
      result.current.route.conditions.map((condition) => condition.value),
    ).toEqual(["20", "silver"]);

    act(() =>
      result.current.route.handleConditionsChange([
        { field: "denomination", id: "a", negated: false, value: "1" },
      ]),
    );

    expect(result.current.route.conditions[0].value).toBe("1");

    act(() => result.current.route.handleApplyTagFilter("proof"));

    expect(
      result.current.route.conditions.map((condition) => condition.value),
    ).toEqual(["1", "proof"]);

    act(() => result.current.route.handleConditionsChange([]));

    expect(result.current.location.search).not.toContain("fc=");

    act(() => result.current.route.clearSortParam());

    expect(result.current.location.search).not.toContain("sort");

    act(() => result.current.route.handleClearFilters());

    expect(result.current.location.search).not.toContain("collection");

    act(() => result.current.route.handleResetView());

    expect(setSavedSort).toHaveBeenCalledWith({
      sortDirection: "asc",
      sortKey: undefined,
    });
    expect(result.current.location.search).toBe("");
  });
});

describe("useAllNotesRoute slideshow and previews", () => {
  test("opens, indexes, and closes the slideshow", () => {
    expect.hasAssertions();

    const { result } = setup();

    act(() => result.current.route.openSlideshow(SECOND_NOTE_ID));

    expect(result.current.location.hash).toBe("#slideshow/20");
    expect(result.current.route.slideshowActive).toBe(true);
    expect(result.current.route.slideshowNoteId).toBe(SECOND_NOTE_ID);
    expect(result.current.route.previewKind).toBeUndefined();

    act(() =>
      result.current.route.handleChangeSlideshowIndex(
        (current) => current + 1,
        notes,
      ),
    );

    expect(result.current.location.hash).toBe("#slideshow/30");

    act(() =>
      result.current.route.handleChangeSlideshowIndex(
        (current) => current - WRAP_INDEX_STEP,
        notes,
      ),
    );

    expect(result.current.location.hash).toBe("#slideshow/20");

    act(() => result.current.route.handleChangeSlideshowIndex(0, []));

    expect(result.current.location.hash).toBe("#slideshow/20");

    act(() => result.current.route.handleCloseSlideshow());

    expect(result.current.location.hash).toBe("");
  });

  test("opens and closes a preview page", () => {
    expect.hasAssertions();

    const { result } = setup({ initialEntry: "/all-notes#slideshow/20" });

    act(() => result.current.route.handleOpenPreview(SECOND_NOTE_ID, "back"));

    expect(result.current.location.hash).toBe("#slideshow/20/preview/back");
    expect(result.current.route.previewKind).toBe("back");

    act(() => result.current.route.handleClosePreview(SECOND_NOTE_ID));

    expect(result.current.location.hash).toBe("#slideshow/20");
  });

  test("moving a preview wraps across pages and notes, and ignores no-ops", () => {
    expect.hasAssertions();

    const { result } = setup({
      initialEntry: "/all-notes#slideshow/20/preview/front",
      previewKinds: ["front", "back"],
    });

    act(() => result.current.route.movePreview(1, notes));

    expect(result.current.location.hash).toBe("#slideshow/20/preview/back");

    act(() => result.current.route.movePreview(1, notes));

    expect(result.current.location.hash).toBe("#slideshow/30/preview/front");

    act(() => result.current.route.movePreview(PREVIEW_STEPS_BACK, notes));

    expect(result.current.location.hash).toBe("#slideshow/20/preview/front");

    act(() => result.current.route.movePreview(1, [{ id: 99 }]));

    expect(result.current.location.hash).toBe("#slideshow/20/preview/front");
  });

  test("moving a preview handles an unknown preview kind and a missing note", () => {
    expect.hasAssertions();

    const { result } = setup({
      initialEntry: "/all-notes#slideshow/20/preview/back",
      previewKinds: ["front"],
    });

    act(() => result.current.route.movePreview(1, notes));

    expect(result.current.location.hash).toBe("#slideshow/20/preview/front");

    act(() => result.current.route.movePreview(-1, notes));

    expect(result.current.location.hash).toBe("#slideshow/10/preview/front");
  });

  test("preview actions return early when no preview is open", () => {
    expect.hasAssertions();

    const { result } = setup({ initialEntry: "/all-notes" });

    act(() => result.current.route.movePreview(1, notes));
    act(() => result.current.route.jumpToPreview(1, notes));
    let moved = true;
    act(() => {
      moved = result.current.route.jumpPreview("start", notes);
    });

    expect(moved).toBe(false);
    expect(result.current.location.hash).toBe("");
  });

  test("jumps to a preview position clamped to the available pages", () => {
    expect.hasAssertions();

    const { result } = setup({
      initialEntry: "/all-notes#slideshow/20/preview/front",
      previewKinds: ["front", "back"],
    });

    act(() => result.current.route.jumpToPreview(FAR_PREVIEW_INDEX, notes));

    expect(result.current.location.hash).toBe("#slideshow/30/preview/back");

    act(() =>
      result.current.route.jumpToPreview(NEGATIVE_PREVIEW_INDEX, notes),
    );

    expect(result.current.location.hash).toBe("#slideshow/10/preview/front");
  });

  test("jumps a preview to the start or end and reports whether it moved", () => {
    expect.hasAssertions();

    const { result } = setup({
      initialEntry: "/all-notes#slideshow/20/preview/back",
      previewKinds: ["front", "back"],
    });

    let moved = false;
    act(() => {
      moved = result.current.route.jumpPreview("start", notes);
    });

    expect(moved).toBe(true);
    expect(result.current.location.hash).toBe("#slideshow/10/preview/front");

    act(() => result.current.route.handleOpenPreview(SECOND_NOTE_ID, "back"));
    act(() => {
      moved = result.current.route.jumpPreview("end", notes);
    });

    expect(moved).toBe(true);
    expect(result.current.location.hash).toBe("#slideshow/30/preview/back");

    act(() => result.current.route.handleOpenPreview(FIRST_NOTE_ID, "front"));
    act(() => {
      moved = result.current.route.jumpPreview("start", notes);
    });

    expect(moved).toBe(false);

    act(() => result.current.route.handleOpenPreview(THIRD_NOTE_ID, "back"));
    act(() => {
      moved = result.current.route.jumpPreview("end", notes);
    });

    expect(moved).toBe(false);

    act(() => {
      moved = result.current.route.jumpPreview("end", [{ id: 99 }]);
    });

    expect(moved).toBe(true);
  });
});
