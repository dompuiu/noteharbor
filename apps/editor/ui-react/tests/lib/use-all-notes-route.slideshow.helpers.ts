import { act } from "@testing-library/react";
import { expect } from "vitest";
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
      readonly handleChangeSlideshowIndex: (
        change: number | ((current: number) => number),
        visibleNotes: readonly { readonly id: number }[],
      ) => void;
      readonly handleClosePreview: (noteId: number) => void;
      readonly handleCloseSlideshow: () => void;
      readonly handleOpenPreview: (noteId: number, kind: string) => void;
      readonly jumpPreview: (
        edge: "start" | "end",
        visibleNotes: readonly { readonly id: number }[],
      ) => boolean;
      readonly jumpToPreview: (
        index: number,
        visibleNotes: readonly { readonly id: number }[],
      ) => void;
      readonly movePreview: (
        offset: number,
        visibleNotes: readonly { readonly id: number }[],
      ) => void;
      readonly openSlideshow: (noteId: number) => void;
      readonly previewKind: string | undefined;
      readonly slideshowActive: boolean;
      readonly slideshowNoteId: number | undefined;
    };
  };
}

const { FIRST_NOTE_ID, SECOND_NOTE_ID, THIRD_NOTE_ID, notes } =
    useAllNotesRouteSupport,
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
  },
  changeIndexAndExpectHash = function changeIndexAndExpectHash(
    result: RouteResult,
    change: number | ((current: number) => number),
    expectedHash: string,
  ): void {
    act(() => {
      result.current.route.handleChangeSlideshowIndex(change, notes);
    });

    expect(result.current.location.hash).toBe(expectedHash);
  },
  movePreviewAndExpectHash = function movePreviewAndExpectHash(
    result: RouteResult,
    offset: number,
    expectedHash: string,
  ): void {
    act(() => {
      result.current.route.movePreview(offset, notes);
    });

    expect(result.current.location.hash).toBe(expectedHash);
  },
  jumpToPreviewAndExpectHash = function jumpToPreviewAndExpectHash(
    result: RouteResult,
    index: number,
    expectedHash: string,
  ): void {
    act(() => {
      result.current.route.jumpToPreview(index, notes);
    });

    expect(result.current.location.hash).toBe(expectedHash);
  },
  runJumpPreviewStart = function runJumpPreviewStart(
    result: RouteResult,
  ): void {
    let isMoved = false;

    act(() => {
      isMoved = result.current.route.jumpPreview("start", notes);
    });

    expect(isMoved).toBe(true);
    expect(result.current.location.hash).toBe("#slideshow/10/preview/front");
  },
  runJumpPreviewReopenStart = function runJumpPreviewReopenStart(
    result: RouteResult,
  ): void {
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
  },
  runJumpPreviewReopenEnd = function runJumpPreviewReopenEnd(
    result: RouteResult,
  ): void {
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
  },
  runJumpPreviewOpenBackEnd = function runJumpPreviewOpenBackEnd(
    result: RouteResult,
  ): void {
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
  },
  slideshowHelperModule = {
    changeIndexAndExpectHash,
    closeSlideshowAndExpectEmptyHash,
    expectJumpPreviewOutcome,
    jumpToPreviewAndExpectHash,
    movePreviewAndExpectHash,
    notes,
    openSlideshowAndExpectState,
    runJumpPreviewOpenBackEnd,
    runJumpPreviewReopenEnd,
    runJumpPreviewReopenStart,
    runJumpPreviewStart,
  };

export default slideshowHelperModule;
