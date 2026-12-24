import { act } from "@testing-library/react";
import { expect } from "vitest";
import slideshowHelperModule from "./use-all-notes-route.slideshow.helpers";
import useAllNotesRouteSupport from "./use-all-notes-route.support";

const {
    FAR_PREVIEW_INDEX,
    NEGATIVE_PREVIEW_INDEX,
    PREVIEW_STEPS_BACK,
    SECOND_NOTE_ID,
    WRAP_INDEX_STEP,
    setup,
  } = useAllNotesRouteSupport,
  {
    changeIndexAndExpectHash,
    closeSlideshowAndExpectEmptyHash,
    jumpToPreviewAndExpectHash,
    movePreviewAndExpectHash,
    notes,
    openSlideshowAndExpectState,
    runJumpPreviewOpenBackEnd,
    runJumpPreviewReopenEnd,
    runJumpPreviewReopenStart,
    runJumpPreviewStart,
  } = slideshowHelperModule,
  runIndexWrapTest = function runIndexWrapTest(): void {
    const { result } = setup();

    openSlideshowAndExpectState(result, SECOND_NOTE_ID, "#slideshow/20");
    changeIndexAndExpectHash(result, (current) => current + 1, "#slideshow/30");
    changeIndexAndExpectHash(
      result,
      (current) => current - WRAP_INDEX_STEP,
      "#slideshow/20",
    );
    act(() => {
      result.current.route.handleChangeSlideshowIndex(0, []);
    });

    expect(result.current.location.hash).toBe("#slideshow/20");

    closeSlideshowAndExpectEmptyHash(result);
  },
  runPreviewOpenCloseTest = function runPreviewOpenCloseTest(): void {
    const { result } = setup({
      initialEntry: "/all-notes#slideshow/20",
    });

    act(() => {
      result.current.route.handleOpenPreview(SECOND_NOTE_ID, "back");
    });

    expect(result.current.location.hash).toBe("#slideshow/20/preview/back");
    expect(result.current.route.previewKind).toBe("back");

    act(() => {
      result.current.route.handleClosePreview(SECOND_NOTE_ID);
    });

    expect(result.current.location.hash).toBe("#slideshow/20");
  },
  runPreviewMoveWrapTest = function runPreviewMoveWrapTest(): void {
    const { result } = setup({
      initialEntry: "/all-notes#slideshow/20/preview/front",
      previewKinds: ["front", "back"],
    });

    movePreviewAndExpectHash(result, 1, "#slideshow/20/preview/back");
    movePreviewAndExpectHash(result, 1, "#slideshow/30/preview/front");
    movePreviewAndExpectHash(
      result,
      PREVIEW_STEPS_BACK,
      "#slideshow/20/preview/front",
    );
    act(() => {
      result.current.route.movePreview(1, [{ id: 99 }]);
    });

    expect(result.current.location.hash).toBe("#slideshow/20/preview/front");
  },
  runPreviewMoveUnknownKindTest =
    function runPreviewMoveUnknownKindTest(): void {
      const { result } = setup({
        initialEntry: "/all-notes#slideshow/20/preview/back",
        previewKinds: ["front"],
      });

      movePreviewAndExpectHash(result, 1, "#slideshow/20/preview/front");
      act(() => {
        result.current.route.movePreview(-1, notes);
      });

      expect(result.current.location.hash).toBe("#slideshow/10/preview/front");
    },
  runPreviewClosedEarlyReturnTest =
    function runPreviewClosedEarlyReturnTest(): void {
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
    },
  runPreviewJumpClampTest = function runPreviewJumpClampTest(): void {
    const { result } = setup({
      initialEntry: "/all-notes#slideshow/20/preview/front",
      previewKinds: ["front", "back"],
    });

    jumpToPreviewAndExpectHash(
      result,
      FAR_PREVIEW_INDEX,
      "#slideshow/30/preview/back",
    );
    jumpToPreviewAndExpectHash(
      result,
      NEGATIVE_PREVIEW_INDEX,
      "#slideshow/10/preview/front",
    );
  },
  runPreviewJumpStartEndTest = function runPreviewJumpStartEndTest(): void {
    const { result } = setup({
      initialEntry: "/all-notes#slideshow/20/preview/back",
      previewKinds: ["front", "back"],
    });

    runJumpPreviewStart(result);
    runJumpPreviewOpenBackEnd(result);
    runJumpPreviewReopenStart(result);
    runJumpPreviewReopenEnd(result);
  },
  slideshowCases: readonly (readonly [string, () => void])[] = [
    ["opens, indexes, and closes the slideshow", runIndexWrapTest],
    ["opens and closes a preview page", runPreviewOpenCloseTest],
    [
      "moving a preview wraps across pages and notes, and ignores no-ops",
      runPreviewMoveWrapTest,
    ],
    [
      "moving a preview handles an unknown preview kind and a missing note",
      runPreviewMoveUnknownKindTest,
    ],
    [
      "preview actions return early when no preview is open",
      runPreviewClosedEarlyReturnTest,
    ],
    [
      "jumps to a preview position clamped to the available pages",
      runPreviewJumpClampTest,
    ],
    [
      "jumps a preview to the start or end and reports whether it moved",
      runPreviewJumpStartEndTest,
    ],
  ],
  slideshowScenariosModule = {
    slideshowCases,
  };

export default slideshowScenariosModule;
