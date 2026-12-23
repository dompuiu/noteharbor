import { describe, expect, test } from "vitest";
import { act } from "@testing-library/react";
import useAllNotesRouteSupport from "./use-all-notes-route.support";

interface JumpOutcome {
  readonly edge: "end" | "start";
  readonly expectedHash?: string;
  readonly expectedMoved: boolean;
  readonly notes: readonly { readonly id: number }[];
}

interface RouteResult {
  readonly current: {
    readonly location: {
      readonly hash: string;
    };
    readonly route: {
      readonly handleCloseSlideshow: () => void;
      readonly handleOpenPreview: (noteId: number, kind: string) => void;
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

const {
    FAR_PREVIEW_INDEX,
    FIRST_NOTE_ID,
    NEGATIVE_PREVIEW_INDEX,
    PREVIEW_STEPS_BACK,
    SECOND_NOTE_ID,
    THIRD_NOTE_ID,
    WRAP_INDEX_STEP,
    notes,
    setup,
  } = useAllNotesRouteSupport,
  openSlideshowAndExpectState = function openSlideshowAndExpectState(
    result: RouteResult,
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
    result: RouteResult,
  ): void {
    act(() => {
      result.current.route.handleCloseSlideshow();
    });

    expect(result.current.location.hash).toBe("");
  },
  expectJumpPreviewOutcome = function expectJumpPreviewOutcome(
    result: RouteResult,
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
    result: RouteResult,
    open: { readonly kind: "back" | "front"; readonly noteId: number },
    outcome: JumpOutcome,
  ): void {
    act(() => {
      result.current.route.handleOpenPreview(open.noteId, open.kind);
    });

    expectJumpPreviewOutcome(result, outcome);
  };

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
